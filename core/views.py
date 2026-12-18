from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.models import Mesa, Plato, Insumo, Caja
from decimal import Decimal
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import status
from core.models import Comanda, PerfilUsuario
from core.serializers import (AbrirComandaSerializer, ComandaSerializer)
from core.serializers import (MesaEstadoSerializer, PlatoMenuSerializer, InsumoSerializer)
from accounts.permissions import (IsAdminOrMozo, IsAdminOrCajero)
from collections import defaultdict
from decimal import Decimal
from core.models import (Comanda, LineaComanda, RecetaInsumo, Insumo, Plato, PerfilUsuario)
from core.serializers import (AgregarPlatoSerializer, LineaComandaSerializer)
from django.utils import timezone
from core.models import (Comanda, LineaComanda, PerfilUsuario)
from core.serializers import AbrirCajaSerializer
from decimal import Decimal, InvalidOperation
from core.models import Caja, Pago
from core.models import Caja, Pago, PerfilUsuario
from core.models import Caja, PerfilUsuario
from django.db.models import Sum, Count
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.permissions import BasePermission
from rest_framework.parsers import (JSONParser, MultiPartParser, FormParser)
from core.models import Categoria
from core.menu_admin_serializers import (CategoriaAdminSerializer, PlatoAdminSerializer)
from core.models import Unidad
from core.inventario_serializers import ( UnidadAdminSerializer, InsumoAdminSerializer, AjusteStockSerializer, calcular_stock_comprometido)
from core.recetas_serializers import (GuardarRecetaSerializer)
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from django.db.models import F, Sum, Count
from core.usuarios_serializers import UsuarioAdminSerializer
from core.models import Zona
from core.mesas_admin_serializers import (ZonaAdminSerializer, MesaAdminSerializer)




# =====================================
# CONSULTAR ESTADO DE MESAS
# =====================================

class EstadoMesasView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrMozo]

    def get(self, request):

        mesas = Mesa.objects.select_related(
            'zona'
        ).all().order_by('numero')

        datos = MesaEstadoSerializer(
            mesas,
            many=True
        ).data

        return Response({
            'total': len(datos),
            'mesas': datos
        })


# =====================================
# CONSULTAR MENU
# =====================================

class MenuView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrMozo]

    def get(self, request):

        platos = Plato.objects.select_related(
            'categoria'
        ).all().order_by(
            'categoria__orden_display',
            'nombre'
        )

        datos = PlatoMenuSerializer(
            platos,
            many=True
        ).data

        return Response({
            'total': len(datos),
            'platos': datos
        })


# =====================================
# CONSULTAR INVENTARIO
# =====================================

class InventarioView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrCajero]

    def get(self, request):

        insumos = Insumo.objects.select_related(
            'unidad'
        ).all().order_by('nombre')

        datos = InsumoSerializer(
            insumos,
            many=True
        ).data

        return Response({
            'total': len(datos),
            'insumos': datos
        })



# ABRIR COMANDA


class AbrirComandaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrMozo]

    def post(self, request):

        entrada = AbrirComandaSerializer(data=request.data)

        entrada.is_valid(raise_exception=True)

        mesa_id = entrada.validated_data['mesa_id']

        try:

            with transaction.atomic():

                # Bloquear la mesa durante la operacion
                mesa = Mesa.objects.select_for_update().get(
                    pk=mesa_id
                )

                # Verificar disponibilidad
                if mesa.estado != 'LIBRE':

                    return Response(
                        {
                            'error': 'La mesa no esta disponible.',
                            'estado_actual': mesa.estado
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # Verificar comandas activas
                comanda_activa = Comanda.objects.filter(
                    mesa_id=mesa.id,
                    estado__in=[
                        'ABIERTA',
                        'EN_PREPARACION',
                        'LISTA'
                    ]
                ).exists()

                if comanda_activa:

                    return Response(
                        {
                            'error': 'La mesa ya tiene una comanda activa.'
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # Obtener perfil del usuario autenticado
                perfil = PerfilUsuario.objects.get(
                    usuario_id=request.user.id,
                    activo=True
                )

                # Crear comanda
                comanda = Comanda.objects.create(
                    mesa=mesa,
                    mozo=perfil,
                    estado='ABIERTA',
                    fecha_apertura=timezone.now(),
                    total=Decimal('0.00')
                )

                # Actualizar estado de la mesa
                mesa.estado = 'OCUPADA'

                mesa.save(
                    update_fields=['estado']
                )

            return Response(
                {
                    'mensaje': 'Comanda abierta correctamente.',
                    'comanda': ComandaSerializer(comanda).data
                },
                status=status.HTTP_201_CREATED
            )

        except Mesa.DoesNotExist:

            return Response(
                {
                    'error': 'La mesa indicada no existe.'
                },
                status=status.HTTP_404_NOT_FOUND
            )

        except PerfilUsuario.DoesNotExist:

            return Response(
                {
                    'error': 'El usuario no tiene un perfil activo.'
                },
                status=status.HTTP_403_FORBIDDEN
            )



# AGREGAR PLATOS A UNA COMANDA


class AgregarPlatoComandaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrMozo]

    def post(self, request, comanda_id):

        entrada = AgregarPlatoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)

        plato_id = entrada.validated_data['plato_id']
        cantidad = entrada.validated_data['cantidad']
        observacion = entrada.validated_data.get('observacion')

        try:

            with transaction.atomic():

                # 1. BLOQUEAR Y CONSULTAR COMANDA

                comanda = Comanda.objects.select_for_update().get(
                    pk=comanda_id
                )

                if comanda.estado != 'ABIERTA':

                    return Response(
                        {
                            'error': 'La comanda no se encuentra abierta.'
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 2. VERIFICAR PERFIL DEL USUARIO

                perfil = PerfilUsuario.objects.get(
                    usuario_id=request.user.id,
                    activo=True
                )

                if (
                    perfil.rol == 'MOZO'
                    and comanda.mozo_id != perfil.id
                ):

                    return Response(
                        {
                            'error': 'No puedes modificar esta comanda.'
                        },
                        status=status.HTTP_403_FORBIDDEN
                    )

                # 3. CONSULTAR PLATO

                plato = Plato.objects.select_for_update().get(pk=plato_id)

                if not plato.disponible or not plato.categoria.activo:

                    return Response(
                        {
                            'error': 'El plato no esta disponible.'
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 4. CONSULTAR RECETA

                recetas = list(
                    RecetaInsumo.objects
                    .select_related('insumo__unidad')
                    .filter(plato_id=plato.id)
                    .order_by('insumo_id')
                )

                if not recetas:

                    return Response(
                        {
                            'error': 'El plato no tiene una receta configurada.'
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                insumo_ids = [
                    receta.insumo_id for receta in recetas
                ]

                # 5. BLOQUEAR INSUMOS PARA VALIDAR STOCK

                insumos = list(
                    Insumo.objects
                    .select_for_update()
                    .filter(id__in=insumo_ids)
                    .order_by('id')
                )

                insumos_por_id = {
                    insumo.id: insumo for insumo in insumos
                }

                # 6. CALCULAR INSUMOS COMPROMETIDOS
                # Se consideran las lineas de todas las
                # comandas que todavia no han sido cobradas.

                recetas_relacionadas = list(
                    RecetaInsumo.objects.filter(
                        insumo_id__in=insumo_ids
                    ).values(
                        'plato_id',
                        'insumo_id',
                        'cantidad_por_porcion'
                    )
                )

                platos_relacionados = {
                    receta['plato_id']
                    for receta in recetas_relacionadas
                }

                lineas_activas = LineaComanda.objects.filter(
                    comanda__estado__in=[
                        'ABIERTA',
                        'EN_PREPARACION',
                        'LISTA'
                    ],
                    plato_id__in=platos_relacionados
                ).values(
                    'plato_id',
                    'cantidad'
                )

                cantidades_por_plato = defaultdict(int)

                for linea in lineas_activas:

                    cantidades_por_plato[
                        linea['plato_id']
                    ] += linea['cantidad']

                comprometido_por_insumo = defaultdict(
                    lambda: Decimal('0')
                )

                for receta in recetas_relacionadas:

                    comprometido_por_insumo[
                        receta['insumo_id']
                    ] += (
                        receta['cantidad_por_porcion']
                        * cantidades_por_plato[receta['plato_id']]
                    )

                # 7. VALIDAR STOCK NECESARIO

                insuficientes = []

                for receta in recetas:

                    insumo = insumos_por_id[receta.insumo_id]

                    requerido = (
                        receta.cantidad_por_porcion * cantidad
                    )

                    comprometido = comprometido_por_insumo[
                        insumo.id
                    ]

                    disponible = (
                        insumo.stock_actual - comprometido
                    )

                    if disponible < requerido:

                        insuficientes.append({
                            'insumo': insumo.nombre,
                            'unidad': insumo.unidad.abreviatura,
                            'stock_actual': str(insumo.stock_actual),
                            'comprometido': str(comprometido),
                            'disponible': str(max(
                                disponible,
                                Decimal('0')
                            )),
                            'requerido': str(requerido),
                            'faltante': str(requerido - disponible)
                        })

                if insuficientes:

                    return Response(
                        {
                            'error': 'Stock insuficiente para agregar el plato.',
                            'insumos_insuficientes': insuficientes
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 8. CALCULAR SUBTOTAL

                subtotal = (
                    plato.precio * cantidad
                ).quantize(Decimal('0.01'))

                # 9. REGISTRAR LINEA DE COMANDA

                linea = LineaComanda.objects.create(
                    comanda=comanda,
                    plato=plato,
                    cantidad=cantidad,
                    subtotal=subtotal,
                    observacion=observacion,
                    estado='PENDIENTE'
                )

                # 10. ACTUALIZAR TOTAL DE COMANDA

                comanda.total = (
                    comanda.total + subtotal
                ).quantize(Decimal('0.01'))

                comanda.save(
                    update_fields=['total']
                )

            return Response(
                {
                    'mensaje': 'Plato agregado correctamente.',
                    'linea': LineaComandaSerializer(linea).data,
                    'total_comanda': str(comanda.total)
                },
                status=status.HTTP_201_CREATED
            )

        except Comanda.DoesNotExist:

            return Response(
                {'error': 'La comanda no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )

        except Plato.DoesNotExist:

            return Response(
                {'error': 'El plato no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )

        except PerfilUsuario.DoesNotExist:

            return Response(
                {'error': 'El usuario no tiene un perfil activo.'},
                status=status.HTTP_403_FORBIDDEN
            )


# ENVIAR COMANDA A COCINA


class EnviarLineaCocinaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrMozo]

    def post(self, request, linea_id):

        try:

            with transaction.atomic():

                # 1. BUSCAR Y BLOQUEAR LA LINEA

                linea = LineaComanda.objects.select_for_update().get(
                    pk=linea_id
                )

                # 2. VERIFICAR USUARIO

                perfil = PerfilUsuario.objects.get(
                    usuario_id=request.user.id,
                    activo=True
                )

                if perfil.rol not in ['ADMIN', 'MOZO']:

                    return Response(
                        {'error': 'No tienes permiso para enviar pedidos.'},
                        status=status.HTTP_403_FORBIDDEN
                    )

                # 3. BLOQUEAR COMANDA

                comanda = Comanda.objects.select_for_update().get(
                    pk=linea.comanda_id
                )

                if (
                    perfil.rol == 'MOZO'
                    and comanda.mozo_id != perfil.id
                ):

                    return Response(
                        {'error': 'No puedes enviar esta comanda.'},
                        status=status.HTTP_403_FORBIDDEN
                    )

                # 4. VALIDAR ESTADO

                if comanda.estado != 'ABIERTA':

                    return Response(
                        {
                            'error': 'La comanda ya fue enviada o no esta abierta.'
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                if linea.estado != 'PENDIENTE':

                    return Response(
                        {'error': 'La linea no esta pendiente.'},
                        status=status.HTTP_409_CONFLICT
                    )

                # 5. CAMBIAR ESTADO DE COMANDA

                comanda.estado = 'EN_PREPARACION'

                comanda.save(
                    update_fields=['estado']
                )

                # 6. RECUPERAR TODAS LAS LINEAS DEL PEDIDO

                lineas = LineaComanda.objects.filter(
                    comanda_id=comanda.id
                ).select_related(
                    'plato',
                    'comanda__mesa'
                )

            return Response(
                {
                    'mensaje': 'Pedido enviado correctamente a cocina.',
                    'comanda_id': comanda.id,
                    'mesa': comanda.mesa.numero,
                    'estado_comanda': comanda.estado,
                    'lineas': LineaComandaSerializer(
                        lineas,
                        many=True
                    ).data
                },
                status=status.HTTP_200_OK
            )

        except LineaComanda.DoesNotExist:

            return Response(
                {'error': 'La linea de comanda no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )

        except PerfilUsuario.DoesNotExist:

            return Response(
                {'error': 'El usuario no tiene un perfil activo.'},
                status=status.HTTP_403_FORBIDDEN
            )

        except Comanda.DoesNotExist:

            return Response(
                {'error': 'La comanda no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )


# COCINA KDS - CONSULTAR PEDIDOS PENDIENTES


class CocinaPendientesView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # 1. IDENTIFICAR PERFIL

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil or perfil.rol not in ['COCINERO', 'ADMIN']:

            return Response(
                {'error': 'No tienes permiso para consultar cocina.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. CONSULTAR LINEAS ACTIVAS EN COCINA

        lineas = LineaComanda.objects.filter(
            comanda__estado='EN_PREPARACION',
            estado__in=['PENDIENTE', 'EN_PREP']
        ).select_related(
            'comanda__mesa',
            'plato'
        ).order_by(
            'comanda__fecha_apertura',
            'comanda_id',
            'id'
        )

        # 3. CONSTRUIR RESPUESTA

        ahora = timezone.now()

        pedidos = []

        for linea in lineas:

            segundos = int(
                (ahora - linea.comanda.fecha_apertura).total_seconds()
            )

            pedidos.append({

                'linea_id': linea.id,

                'comanda_id': linea.comanda_id,

                'mesa': linea.comanda.mesa.numero,

                'plato': linea.plato.nombre,

                'cantidad': linea.cantidad,

                'observacion': linea.observacion,

                'estado': linea.estado,

                'tiempo_preparacion_min':
                    linea.plato.tiempo_preparacion_min,

                'segundos_desde_apertura': segundos

            })

        # 4. DEVOLVER RESULTADOS

        return Response(
            {
                'total': len(pedidos),
                'pedidos': pedidos
            },
            status=status.HTTP_200_OK
        )


# COCINA KDS - ACTUALIZAR ESTADO DE PLATO



class ActualizarEstadoLineaView(APIView):

    permission_classes = [IsAuthenticated]

    def patch(self, request, linea_id):

        # 1. VERIFICAR QUE SEA COCINERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil or perfil.rol != 'COCINERO':

            return Response(
                {
                    'error': 'Solo el cocinero puede actualizar los estados.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. VALIDAR ESTADO SOLICITADO

        nuevo_estado = request.data.get('estado')

        if nuevo_estado not in ['EN_PREP', 'LISTO']:

            return Response(
                {
                    'error': 'Estado no valido. Use EN_PREP o LISTO.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # 3. LOCALIZAR LA LINEA

        datos = LineaComanda.objects.filter(
            pk=linea_id
        ).values('comanda_id').first()

        if not datos:

            return Response(
                {'error': 'La linea no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )

        try:

            with transaction.atomic():

                # 4. BLOQUEAR COMANDA Y LINEA

                comanda = Comanda.objects.select_for_update().get(
                    pk=datos['comanda_id']
                )

                linea = LineaComanda.objects.select_for_update().get(
                    pk=linea_id
                )

                if comanda.estado != 'EN_PREPARACION':

                    return Response(
                        {
                            'error': 'La comanda no esta en preparacion.'
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 5. VALIDAR TRANSICION

                transiciones = {
                    'PENDIENTE': 'EN_PREP',
                    'EN_PREP': 'LISTO'
                }

                estado_permitido = transiciones.get(linea.estado)

                if nuevo_estado != estado_permitido:

                    return Response(
                        {
                            'error': 'Transicion de estado no permitida.',
                            'estado_actual': linea.estado,
                            'estado_siguiente_permitido': estado_permitido
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 6. REGISTRAR INICIO DE PREPARACION

                duracion_preparacion = None

                if nuevo_estado == 'EN_PREP':

                    linea.fecha_inicio_preparacion = timezone.now()

                    linea.estado = 'EN_PREP'

                    linea.save(
                        update_fields=[
                            'estado',
                            'fecha_inicio_preparacion'
                        ]
                    )

                # 7. REGISTRAR FINALIZACION

                elif nuevo_estado == 'LISTO':

                    if not linea.fecha_inicio_preparacion:

                        return Response(
                            {
                                'error': 'No existe fecha de inicio de preparacion para calcular el tiempo real.'
                            },
                            status=status.HTTP_409_CONFLICT
                        )

                    linea.fecha_fin_preparacion = timezone.now()

                    diferencia = (
                        linea.fecha_fin_preparacion
                        - linea.fecha_inicio_preparacion
                    )

                    duracion_preparacion = round(
                        diferencia.total_seconds() / 60,
                        2
                    )

                    linea.estado = 'LISTO'

                    linea.save(
                        update_fields=[
                            'estado',
                            'fecha_fin_preparacion'
                        ]
                    )

                # 8. VERIFICAR SI TODOS LOS PLATOS ESTAN LISTOS

                if nuevo_estado == 'LISTO':

                    pendientes = LineaComanda.objects.filter(
                        comanda_id=comanda.id
                    ).exclude(
                        estado__in=['LISTO', 'ENTREGADO']
                    ).exists()

                    if not pendientes:

                        comanda.estado = 'LISTA'

                        comanda.save(
                            update_fields=['estado']
                        )

                # 9. DEVOLVER RESULTADO

                return Response(
                    {
                        'mensaje': 'Estado actualizado correctamente.',
                        'linea_id': linea.id,
                        'plato': linea.plato.nombre,
                        'estado_linea': linea.estado,
                        'fecha_inicio_preparacion': linea.fecha_inicio_preparacion,
                        'fecha_fin_preparacion': linea.fecha_fin_preparacion,
                        'duracion_preparacion_min': duracion_preparacion,
                        'comanda_id': comanda.id,
                        'estado_comanda': comanda.estado
                    },
                    status=status.HTTP_200_OK
                )

        except (Comanda.DoesNotExist, LineaComanda.DoesNotExist):

            return Response(
                {'error': 'No se encontro la comanda o linea.'},
                status=status.HTTP_404_NOT_FOUND
            )




# GESTION DE CAJA - ABRIR TURNO


class AbrirCajaView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        # 1. IDENTIFICAR PERFIL DEL USUARIO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        # 2. VALIDAR QUE SEA CAJERO

        if not perfil or perfil.rol != 'CAJERO':

            return Response(
                {
                    'error': 'Solo el cajero puede abrir una caja.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # 3. VALIDAR DATOS RECIBIDOS

        entrada = AbrirCajaSerializer(data=request.data)

        entrada.is_valid(raise_exception=True)

        turno = entrada.validated_data['turno']

        saldo_inicial = entrada.validated_data['saldo_inicial']

        try:

            with transaction.atomic():

                # 4. VERIFICAR SI YA EXISTE UNA CAJA ABIERTA

                caja_abierta = Caja.objects.filter(
                    cajero_id=perfil.id,
                    estado='ABIERTA'
                ).first()

                if caja_abierta:

                    return Response(
                        {
                            'error': 'Ya tienes una caja abierta.',
                            'caja_id': caja_abierta.id,
                            'turno': caja_abierta.turno
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 5. REGISTRAR APERTURA DE CAJA

                caja = Caja.objects.create(

                    turno=turno,

                    cajero=perfil,

                    saldo_inicial=saldo_inicial,

                    saldo_final=None,

                    estado='ABIERTA',

                    fecha_apertura=timezone.now(),

                    fecha_cierre=None
                )

            # 6. DEVOLVER RESULTADO

            return Response(
                {
                    'mensaje': 'Caja abierta correctamente.',

                    'caja': {
                        'id': caja.id,
                        'turno': caja.turno,
                        'cajero_id': caja.cajero_id,
                        'usuario': request.user.username,
                        'saldo_inicial': str(caja.saldo_inicial),
                        'estado': caja.estado,
                        'fecha_apertura':
                            caja.fecha_apertura.isoformat()
                    }
                },
                status=status.HTTP_201_CREATED
            )

        except IntegrityError:

            return Response(
                {
                    'error': 'Ya existe una caja abierta para este cajero.'
                },
                status=status.HTTP_409_CONFLICT
            )




# CAJA - CONSULTAR COMANDAS POR COBRAR


class ComandasPorCobrarView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # 1. IDENTIFICAR CAJERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil or perfil.rol != 'CAJERO':

            return Response(
                {
                    'error': 'Solo el cajero puede consultar comandas por cobrar.'
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. VERIFICAR CAJA ABIERTA

        caja = Caja.objects.filter(
            cajero_id=perfil.id,
            estado='ABIERTA'
        ).first()

        if not caja:

            return Response(
                {
                    'error': 'No tienes una caja abierta. Debes abrir un turno.'
                },
                status=status.HTTP_409_CONFLICT
            )

        # 3. CONSULTAR COMANDAS LISTAS

        comandas = Comanda.objects.filter(
            estado='LISTA'
        ).select_related(
            'mesa'
        ).prefetch_related(
            'lineas__plato'
        ).order_by(
            'fecha_apertura'
        )

        resultado = []

        # 4. CONSTRUIR DETALLE DE CADA COMANDA

        for comanda in comandas:

            lineas = []

            for linea in comanda.lineas.all():

                lineas.append({

                    'linea_id': linea.id,

                    'plato_id': linea.plato_id,

                    'plato': linea.plato.nombre,

                    'cantidad': linea.cantidad,

                    'subtotal': str(linea.subtotal),

                    'observacion': linea.observacion,

                    'estado': linea.estado

                })

            resultado.append({

                'comanda_id': comanda.id,

                'mesa': comanda.mesa.numero,

                'estado': comanda.estado,

                'fecha_apertura':
                    comanda.fecha_apertura.isoformat(),

                'total': str(comanda.total),

                'lineas': lineas

            })

        # 5. DEVOLVER RESULTADOS

        return Response(
            {

                'caja': {

                    'id': caja.id,

                    'turno': caja.turno,

                    'saldo_inicial': str(caja.saldo_inicial)

                },

                'total_comandas': len(resultado),

                'comandas': resultado

            },
            status=status.HTTP_200_OK
        )


# CAJA - COBRAR COMANDA


class CobrarComandaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrCajero]

    def post(self, request, comanda_id):

        # 1. IDENTIFICAR AL CAJERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil or perfil.rol not in ['CAJERO', 'ADMIN']:

            return Response(
                {'error': 'No tienes permiso para realizar cobros.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. VALIDAR DATOS DEL PAGO

        metodo = str(request.data.get('metodo', '')).strip().upper()

        if not metodo or len(metodo) > 30:

            return Response(
                {'error': 'Ingrese un metodo de pago valido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            monto_recibido = Decimal(str(request.data.get('monto', '')))

        except (InvalidOperation, TypeError, ValueError):

            return Response(
                {'error': 'El monto recibido no es valido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not monto_recibido.is_finite() or monto_recibido <= 0:

            return Response(
                {'error': 'El monto debe ser mayor que cero.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        referencia = request.data.get('referencia')

        if referencia is not None:
            referencia = str(referencia).strip() or None

        if referencia and len(referencia) > 100:

            return Response(
                {'error': 'La referencia no puede superar 100 caracteres.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 3. LOCALIZAR LA COMANDA

        datos = Comanda.objects.filter(
            pk=comanda_id
        ).values('mesa_id').first()

        if not datos:

            return Response(
                {'error': 'La comanda no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )

        try:

            with transaction.atomic():

                # 4. BLOQUEAR MESA Y COMANDA

                mesa = Mesa.objects.select_for_update().get(
                    pk=datos['mesa_id']
                )

                comanda = Comanda.objects.select_for_update().get(
                    pk=comanda_id
                )

                if comanda.estado != 'LISTA':

                    return Response(
                        {
                            'error': 'La comanda debe estar LISTA para cobrar.',
                            'estado_actual': comanda.estado
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                if mesa.estado != 'OCUPADA':

                    return Response(
                        {'error': 'La mesa no se encuentra ocupada.'},
                        status=status.HTTP_409_CONFLICT
                    )

                # 5. VERIFICAR CAJA ABIERTA

                caja = Caja.objects.select_for_update().filter(
                    cajero_id=perfil.id,
                    estado='ABIERTA'
                ).order_by('-fecha_apertura').first()

                if not caja:

                    return Response(
                        {'error': 'No tienes una caja abierta.'},
                        status=status.HTTP_409_CONFLICT
                    )

                # 6. CALCULAR TOTAL Y VUELTO

                total = comanda.total

                if total <= 0:

                    return Response(
                        {'error': 'La comanda no tiene un total valido.'},
                        status=status.HTTP_409_CONFLICT
                    )

                if monto_recibido < total:

                    return Response(
                        {
                            'error': 'El monto recibido es insuficiente.',
                            'total': str(total),
                            'monto_recibido': str(monto_recibido)
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                vuelto = monto_recibido - total

                # 7. CONSULTAR LINEAS DE LA COMANDA

                lineas = list(
                    LineaComanda.objects.select_for_update().filter(
                        comanda_id=comanda.id
                    ).select_related('plato').order_by('id')
                )

                if not lineas:

                    return Response(
                        {'error': 'La comanda no tiene platos registrados.'},
                        status=status.HTTP_409_CONFLICT
                    )

                pendientes = [
                    linea.id for linea in lineas
                    if linea.estado not in ['LISTO', 'ENTREGADO']
                ]

                if pendientes:

                    return Response(
                        {
                            'error': 'Existen platos que no estan listos.',
                            'lineas_pendientes': pendientes
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 8. CONSULTAR RECETAS

                platos_ids = list(set(
                    linea.plato_id for linea in lineas
                ))

                recetas = RecetaInsumo.objects.filter(
                    plato_id__in=platos_ids
                ).values(
                    'plato_id',
                    'insumo_id',
                    'cantidad_por_porcion'
                )

                recetas_por_plato = {}

                for receta in recetas:

                    recetas_por_plato.setdefault(
                        receta['plato_id'], []
                    ).append(receta)

                # 9. CALCULAR CONSUMO TOTAL DE INSUMOS

                consumo_por_insumo = {}

                for linea in lineas:

                    recetas_plato = recetas_por_plato.get(
                        linea.plato_id, []
                    )

                    if not recetas_plato:

                        return Response(
                            {
                                'error': 'El plato no tiene receta registrada.',
                                'plato': linea.plato.nombre
                            },
                            status=status.HTTP_409_CONFLICT
                        )

                    for receta in recetas_plato:

                        cantidad = (
                            receta['cantidad_por_porcion']
                            * Decimal(linea.cantidad)
                        )

                        insumo_id = receta['insumo_id']

                        consumo_por_insumo[insumo_id] = (
                            consumo_por_insumo.get(
                                insumo_id, Decimal('0')
                            ) + cantidad
                        )

                # 10. BLOQUEAR Y VERIFICAR STOCK

                insumos = list(
                    Insumo.objects.select_for_update().filter(
                        pk__in=sorted(consumo_por_insumo.keys())
                    ).order_by('id')
                )

                insumos_por_id = {
                    insumo.id: insumo for insumo in insumos
                }

                faltantes = []

                for insumo_id, cantidad in consumo_por_insumo.items():

                    insumo = insumos_por_id.get(insumo_id)

                    if not insumo:

                        return Response(
                            {'error': 'No se encontro un insumo de la receta.'},
                            status=status.HTTP_409_CONFLICT
                        )

                    if insumo.stock_actual < cantidad:

                        faltantes.append({
                            'insumo': insumo.nombre,
                            'stock_actual': str(insumo.stock_actual),
                            'cantidad_requerida': str(cantidad)
                        })

                if faltantes:

                    return Response(
                        {
                            'error': 'Stock insuficiente. No se realizo el cobro.',
                            'faltantes': faltantes
                        },
                        status=status.HTTP_409_CONFLICT
                    )

                # 11. DESCONTAR INSUMOS

                for insumo in insumos:

                    insumo.stock_actual -= consumo_por_insumo[
                        insumo.id
                    ]

                    insumo.save(
                        update_fields=['stock_actual']
                    )

                    # Deshabilitar platos si un insumo llega a cero

                    if insumo.stock_actual <= 0:

                        Plato.objects.filter(
                            receta_insumos__insumo_id=insumo.id
                        ).update(
                            disponible=False
                        )

                # 12. REGISTRAR PAGO

                pago = Pago.objects.create(
                    comanda=comanda,
                    caja=caja,
                    metodo=metodo,
                    monto=monto_recibido,
                    vuelto=vuelto,
                    referencia=referencia
                )

                # 13. CAMBIAR ESTADO DE COMANDA

                comanda.estado = 'COBRADA'

                comanda.save(
                    update_fields=['estado']
                )

                # 14. LIBERAR MESA

                mesa.estado = 'LIBRE'

                mesa.save(
                    update_fields=['estado']
                )

                # 15. DEVOLVER RESULTADO

                return Response(
                    {
                        'mensaje': 'Cobro realizado correctamente.',
                        'pago_id': pago.id,
                        'comanda_id': comanda.id,
                        'mesa': mesa.numero,
                        'total': str(total),
                        'metodo': metodo,
                        'monto_recibido': str(monto_recibido),
                        'vuelto': str(vuelto),
                        'estado_comanda': comanda.estado,
                        'estado_mesa': mesa.estado,
                        'insumos_descontados': len(insumos)
                    },
                    status=status.HTTP_200_OK
                )

        except (Comanda.DoesNotExist, Mesa.DoesNotExist):

            return Response(
                {'error': 'No se encontro la comanda o la mesa.'},
                status=status.HTTP_404_NOT_FOUND
            )

            

# CAJA - CERRAR TURNO


class CerrarCajaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrCajero]

    def post(self, request):

        # 1. IDENTIFICAR AL CAJERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil or perfil.rol not in ['CAJERO', 'ADMIN']:

            return Response(
                {'error': 'No tienes permiso para cerrar caja.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. VALIDAR SALDO FINAL DECLARADO

        try:
            saldo_final = Decimal(
                str(request.data.get('saldo_final', ''))
            )

        except (InvalidOperation, TypeError, ValueError):

            return Response(
                {'error': 'Ingrese un saldo final valido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if (
            not saldo_final.is_finite()
            or saldo_final < 0
            or saldo_final > Decimal('99999999.99')
            or saldo_final != saldo_final.quantize(Decimal('0.01'))
        ):

            return Response(
                {'error': 'El saldo final debe ser un importe valido de hasta dos decimales.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:

            with transaction.atomic():

                # 3. BLOQUEAR CAJA ABIERTA

                caja = Caja.objects.select_for_update().filter(
                    cajero_id=perfil.id,
                    estado='ABIERTA'
                ).order_by('-fecha_apertura').first()

                if not caja:

                    return Response(
                        {'error': 'No tienes una caja abierta.'},
                        status=status.HTTP_409_CONFLICT
                    )

                # 4. CONSULTAR PAGOS DEL TURNO

                pagos = Pago.objects.filter(
                    caja_id=caja.id
                ).values(
                    'metodo',
                    'monto',
                    'vuelto'
                )

                # 5. AGRUPAR VENTAS POR METODO

                ventas_por_metodo = {}

                for pago in pagos:

                    metodo = pago['metodo'].upper()

                    venta_neta = (
                        pago['monto'] - pago['vuelto']
                    )

                    ventas_por_metodo[metodo] = (
                        ventas_por_metodo.get(
                            metodo,
                            Decimal('0.00')
                        ) + venta_neta
                    )

                # 6. CALCULAR TOTAL DE VENTAS

                total_ventas = sum(
                    ventas_por_metodo.values(),
                    Decimal('0.00')
                )

                ventas_efectivo = ventas_por_metodo.get(
                    'EFECTIVO',
                    Decimal('0.00')
                )

                # 7. CALCULAR SALDO ESPERADO

                saldo_esperado = (
                    caja.saldo_inicial + ventas_efectivo
                )

                diferencia = saldo_final - saldo_esperado

                # 8. CERRAR CAJA

                caja.saldo_final = saldo_final
                caja.estado = 'CERRADA'
                caja.fecha_cierre = timezone.now()

                caja.save(
                    update_fields=[
                        'saldo_final',
                        'estado',
                        'fecha_cierre'
                    ]
                )

                # 9. CONSTRUIR RESUMEN

                resumen_metodos = [
                    {
                        'metodo': metodo,
                        'total': str(total)
                    }
                    for metodo, total in sorted(
                        ventas_por_metodo.items()
                    )
                ]

                return Response(
                    {
                        'mensaje': 'Turno de caja cerrado correctamente.',
                        'caja_id': caja.id,
                        'turno': caja.turno,
                        'fecha_cierre': caja.fecha_cierre,
                        'saldo_inicial': str(caja.saldo_inicial),
                        'total_ventas': str(total_ventas),
                        'ventas_efectivo': str(ventas_efectivo),
                        'ventas_por_metodo': resumen_metodos,
                        'saldo_esperado': str(saldo_esperado),
                        'saldo_final': str(saldo_final),
                        'diferencia': str(diferencia),
                        'estado': caja.estado
                    },
                    status=status.HTTP_200_OK
                )

        except Exception:

            return Response(
                {'error': 'No se pudo completar el cierre de caja.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )



# CAJA - ABRIR TURNO


class AbrirCajaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrCajero]

    def post(self, request):

        # 1. IDENTIFICAR AL CAJERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil or perfil.rol not in ['CAJERO', 'ADMIN']:

            return Response(
                {'error': 'No tienes permiso para abrir caja.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. VALIDAR DATOS RECIBIDOS

        turno = str(request.data.get('turno', '')).strip().upper()

        try:
            saldo_inicial = Decimal(
                str(request.data.get('saldo_inicial', ''))
            )

        except (InvalidOperation, TypeError, ValueError):

            return Response(
                {'error': 'Ingrese un saldo inicial valido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not turno or len(turno) > 20:

            return Response(
                {'error': 'El turno es obligatorio y debe tener maximo 20 caracteres.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if (
            not saldo_inicial.is_finite()
            or saldo_inicial < 0
            or saldo_inicial > Decimal('99999999.99')
            or saldo_inicial != saldo_inicial.quantize(
                Decimal('0.01')
            )
        ):

            return Response(
                {'error': 'El saldo inicial no es valido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 3. ABRIR CAJA DE FORMA SEGURA

        with transaction.atomic():

            # Bloquear el perfil para evitar aperturas simultaneas

            perfil = PerfilUsuario.objects.select_for_update().get(
                pk=perfil.id
            )

            # Verificar si ya tiene una caja abierta

            caja_abierta = Caja.objects.filter(
                cajero_id=perfil.id,
                estado='ABIERTA'
            ).exists()

            if caja_abierta:

                return Response(
                    {
                        'error': 'Ya tienes un turno de caja abierto.'
                    },
                    status=status.HTTP_409_CONFLICT
                )

            # 4. REGISTRAR APERTURA

            caja = Caja.objects.create(
                turno=turno,
                cajero=perfil,
                saldo_inicial=saldo_inicial,
                saldo_final=None,
                estado='ABIERTA',
                fecha_apertura=timezone.now(),
                fecha_cierre=None
            )

        # 5. DEVOLVER RESULTADO

        return Response(
            {
                'mensaje': 'Turno de caja abierto correctamente.',
                'caja_id': caja.id,
                'turno': caja.turno,
                'cajero_id': perfil.id,
                'saldo_inicial': str(caja.saldo_inicial),
                'estado': caja.estado,
                'fecha_apertura': caja.fecha_apertura
            },
            status=status.HTTP_201_CREATED
        )



# REPORTE DE VENTAS DEL TURNO


class ReporteVentasTurnoView(APIView):

    def get_permissions(self):
        return [
            IsAuthenticated(),
            EsAdministradorMenu()
        ]

    def get(self, request):

        # 1. IDENTIFICAR LA CAJA

        caja_id = request.query_params.get('caja_id')

        if caja_id:

            if not caja_id.isdigit():

                return Response(
                    {'error': 'El ID de caja no es valido.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            caja = Caja.objects.select_related(
                'cajero__usuario'
            ).filter(
                pk=int(caja_id)
            ).first()

        else:

            caja = Caja.objects.select_related(
                'cajero__usuario'
            ).filter(
                estado='ABIERTA'
            ).order_by(
                '-fecha_apertura'
            ).first()

        if not caja:

            return Response(
                {'error': 'No se encontro una caja para consultar.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # 2. CONSULTAR PAGOS DEL TURNO

        pagos = Pago.objects.filter(
            caja_id=caja.id
        ).select_related(
            'comanda__mesa'
        ).order_by(
            'fecha_pago',
            'id'
        )

        # 3. CALCULAR TOTALES

        total_recibido = Decimal('0.00')
        total_vuelto = Decimal('0.00')
        total_ventas = Decimal('0.00')

        resumen_metodos = defaultdict(
            lambda: {
                'operaciones': 0,
                'total_ventas': Decimal('0.00')
            }
        )

        operaciones = []

        # 4. PROCESAR CADA PAGO

        for pago in pagos:

            venta_neta = pago.monto - pago.vuelto

            total_recibido += pago.monto
            total_vuelto += pago.vuelto
            total_ventas += venta_neta

            resumen_metodos[pago.metodo]['operaciones'] += 1

            resumen_metodos[pago.metodo]['total_ventas'] += venta_neta

            operaciones.append({

                'pago_id': pago.id,

                'comanda_id': pago.comanda_id,

                'mesa': pago.comanda.mesa.numero,

                'metodo': pago.metodo,

                'monto_recibido': str(pago.monto),

                'vuelto': str(pago.vuelto),

                'venta_neta': str(venta_neta),

                'referencia': pago.referencia,

                'fecha_pago': pago.fecha_pago

            })

        # 5. ORGANIZAR VENTAS POR METODO DE PAGO

        ventas_por_metodo = []

        for metodo, datos in resumen_metodos.items():

            ventas_por_metodo.append({

                'metodo': metodo,

                'operaciones': datos['operaciones'],

                'total_ventas': str(datos['total_ventas'])

            })

        # 6. IDENTIFICAR CAJERO

        usuario_cajero = caja.cajero.usuario

        nombre_cajero = (
            usuario_cajero.get_full_name()
            or usuario_cajero.username
        )

        # 7. DEVOLVER REPORTE

        return Response({

            'turno': {

                'caja_id': caja.id,

                'nombre_turno': caja.turno,

                'estado': caja.estado,

                'cajero_id': caja.cajero_id,

                'cajero': nombre_cajero,

                'fecha_apertura': caja.fecha_apertura,

                'fecha_cierre': caja.fecha_cierre

            },

            'resumen': {

                'saldo_inicial': str(caja.saldo_inicial),

                'cantidad_operaciones': len(operaciones),

                'total_recibido': str(total_recibido),

                'total_vuelto': str(total_vuelto),

                'total_ventas': str(total_ventas)

            },

            'ventas_por_metodo': ventas_por_metodo,

            'operaciones': operaciones

        }, status=status.HTTP_200_OK)


# REPORTE DE TIEMPOS DE PREPARACION


class ReporteTiemposPreparacionView(APIView):

    def get_permissions(self):
        return [
            IsAuthenticated(),
            EsAdministradorMenu()
        ]

    def get(self, request):

        # 1. CONSULTAR PREPARACIONES FINALIZADAS

        lineas = LineaComanda.objects.filter(
            fecha_inicio_preparacion__isnull=False,
            fecha_fin_preparacion__isnull=False,
            estado__in=['LISTO', 'ENTREGADO']
        ).select_related(
            'plato'
        ).order_by('plato__nombre')

        # 2. AGRUPAR TIEMPOS POR PLATO

        resultados = {}

        for linea in lineas:

            duracion_segundos = (
                linea.fecha_fin_preparacion
                - linea.fecha_inicio_preparacion
            ).total_seconds()

            # Evitar registros con tiempos negativos

            if duracion_segundos < 0:
                continue

            plato_id = linea.plato_id

            if plato_id not in resultados:

                resultados[plato_id] = {
                    'plato_id': plato_id,
                    'plato': linea.plato.nombre,
                    'tiempo_estimado_min': (
                        linea.plato.tiempo_preparacion_min
                    ),
                    'duraciones_segundos': []
                }

            resultados[plato_id]['duraciones_segundos'].append(
                duracion_segundos
            )

        # 3. CALCULAR PROMEDIOS

        reporte = []

        total_preparaciones = 0

        for datos in resultados.values():

            duraciones = datos['duraciones_segundos']

            cantidad = len(duraciones)

            promedio_segundos = sum(duraciones) / cantidad

            promedio_minutos = promedio_segundos / 60

            tiempo_estimado = datos['tiempo_estimado_min']

            diferencia = promedio_minutos - tiempo_estimado

            # 4. COMPARAR TIEMPO REAL CON ESTIMADO

            if diferencia > 0:

                comparacion = 'SUPERA_ESTIMADO'

            elif diferencia < 0:

                comparacion = 'POR_DEBAJO_DEL_ESTIMADO'

            else:

                comparacion = 'IGUAL_AL_ESTIMADO'

            reporte.append({

                'plato_id': datos['plato_id'],

                'plato': datos['plato'],

                'preparaciones_registradas': cantidad,

                'tiempo_promedio_real_min': round(
                    promedio_minutos, 2
                ),

                'tiempo_estimado_min': tiempo_estimado,

                'diferencia_vs_estimado_min': round(
                    diferencia, 2
                ),

                'comparacion': comparacion

            })

            total_preparaciones += cantidad

        # 5. DEVOLVER REPORTE

        return Response({

            'total_platos_con_registros': len(reporte),

            'total_preparaciones': total_preparaciones,

            'resultados': reporte

        }, status=status.HTTP_200_OK)


# REPORTE TOP 5 PLATOS MAS VENDIDOS


class RankingPlatosVendidosView(APIView):

    def get_permissions(self):
        return [
            IsAuthenticated(),
            EsAdministradorMenu()
        ]

    def get(self, request):

        # 1. CONSULTAR PLATOS DE COMANDAS COBRADAS

        ranking = LineaComanda.objects.filter(
            comanda__estado='COBRADA'
        ).values(
            'plato_id',
            'plato__nombre'
        ).annotate(

            unidades_vendidas=Sum('cantidad'),

            comandas_atendidas=Count(
                'comanda_id',
                distinct=True
            ),

            ingresos_generados=Sum('subtotal')

        ).order_by(
            '-unidades_vendidas',
            'plato__nombre'
        )[:5]

        # 2. CONSTRUIR RESULTADOS

        resultados = []

        for puesto, plato in enumerate(ranking, start=1):

            resultados.append({

                'puesto': puesto,

                'plato_id': plato['plato_id'],

                'plato': plato['plato__nombre'],

                'unidades_vendidas': plato['unidades_vendidas'],

                'comandas_atendidas': plato['comandas_atendidas'],

                'ingresos_generados': str(
                    plato['ingresos_generados'] or Decimal('0.00')
                )

            })

        # 3. DEVOLVER RESULTADO

        return Response({

            'titulo': 'Ranking de los 5 platos mas vendidos',

            'criterio': 'Unidades vendidas en comandas cobradas',

            'total_platos_encontrados': len(resultados),

            'ranking': resultados

        }, status=status.HTTP_200_OK)


# REPORTE COMPARATIVO DE TURNOS


class ComparativaTurnosView(APIView):

    def get_permissions(self):
        return [
            IsAuthenticated(),
            EsAdministradorMenu()
        ]

    def get(self, request):

        # 1. CONSULTAR LOS ULTIMOS 10 TURNOS

        cajas = list(
            Caja.objects.select_related(
                'cajero__usuario'
            ).order_by(
                '-fecha_apertura',
                '-id'
            )[:10]
        )

        # Orden cronologico para la comparacion

        cajas.reverse()

        if not cajas:

            return Response({

                'total_turnos_comparados': 0,
                'turnos': [],
                'grafica': {
                    'categorias': [],
                    'ventas': []
                }

            }, status=status.HTTP_200_OK)

        # 2. AGRUPAR PAGOS POR CAJA

        pagos = Pago.objects.filter(
            caja_id__in=[caja.id for caja in cajas]
        ).values(
            'caja_id'
        ).annotate(

            total_recibido=Sum('monto'),

            total_vuelto=Sum('vuelto'),

            operaciones=Count('id')

        )

        resumen_pagos = {
            pago['caja_id']: pago
            for pago in pagos
        }

        # 3. CONSTRUIR LA COMPARATIVA

        resultados = []

        categorias = []

        valores_ventas = []

        venta_anterior = None

        for caja in cajas:

            datos = resumen_pagos.get(caja.id, {})

            total_recibido = (
                datos.get('total_recibido')
                or Decimal('0.00')
            )

            total_vuelto = (
                datos.get('total_vuelto')
                or Decimal('0.00')
            )

            total_ventas = total_recibido - total_vuelto

            operaciones = datos.get('operaciones', 0)

            # 4. CALCULAR VARIACION ENTRE TURNOS

            variacion = None

            variacion_porcentual = None

            if venta_anterior is not None:

                variacion = total_ventas - venta_anterior

                if venta_anterior != 0:

                    variacion_porcentual = round(
                        (variacion / venta_anterior) * 100,
                        2
                    )

            # 5. IDENTIFICAR CAJERO

            usuario = caja.cajero.usuario

            nombre_cajero = (
                usuario.get_full_name()
                or usuario.username
            )

            resultados.append({

                'caja_id': caja.id,

                'turno': caja.turno,

                'estado': caja.estado,

                'cajero': nombre_cajero,

                'fecha_apertura': caja.fecha_apertura,

                'fecha_cierre': caja.fecha_cierre,

                'operaciones': operaciones,

                'total_recibido': str(total_recibido),

                'total_vuelto': str(total_vuelto),

                'total_ventas': str(total_ventas),

                'variacion_vs_turno_anterior': (
                    str(variacion)
                    if variacion is not None else None
                ),

                'variacion_porcentual': variacion_porcentual

            })

            categorias.append(
                f'{caja.turno} - Caja {caja.id}'
            )

            valores_ventas.append(
                float(total_ventas)
            )

            venta_anterior = total_ventas

        # 6. DEVOLVER RESULTADO

        return Response({

            'total_turnos_comparados': len(resultados),

            'criterio': (
                'Ventas netas por turno: '
                'monto recibido menos vuelto.'
            ),

            'turnos': resultados,

            'grafica': {

                'categorias': categorias,

                'ventas': valores_ventas

            }

        }, status=status.HTTP_200_OK)




# PERFIL DEL USUARIO AUTENTICADO


class MiPerfilView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        perfil = PerfilUsuario.objects.filter(
            usuario=request.user,
            activo=True
        ).first()

        if not perfil:

            return Response(
                {'error': 'El usuario no tiene un perfil activo.'},
                status=status.HTTP_403_FORBIDDEN
            )

        return Response({

            'id': request.user.id,

            'username': request.user.username,

            'nombre': (
                request.user.get_full_name()
                or request.user.username
            ),

            'rol': perfil.rol,

            'activo': perfil.activo

        }, status=status.HTTP_200_OK)



# CONSULTAR COMANDA ACTIVA DE UNA MESA


class ComandaActivaMesaView(APIView):

    permission_classes = [IsAuthenticated, IsAdminOrMozo]

    def get(self, request, mesa_id):

        mesa = Mesa.objects.filter(pk=mesa_id).first()

        if not mesa:

            return Response(
                {'error': 'La mesa no existe.'},
                status=status.HTTP_404_NOT_FOUND
            )

        comanda = Comanda.objects.filter(
            mesa_id=mesa_id,
            estado__in=[
                'ABIERTA',
                'EN_PREPARACION',
                'LISTA'
            ]
        ).order_by(
            '-fecha_apertura',
            '-id'
        ).first()

        if not comanda:

            return Response({
                'mesa_id': mesa.id,
                'mesa': mesa.numero,
                'comanda_activa': False,
                'estado_mesa': mesa.estado
            })

        lineas = LineaComanda.objects.filter(
            comanda_id=comanda.id
        ).select_related('plato').order_by('id')

        platos = []

        for linea in lineas:

            platos.append({

                'linea_id': linea.id,
                'plato_id': linea.plato_id,
                'plato': linea.plato.nombre,
                'cantidad': linea.cantidad,
                'precio_unitario': str(linea.plato.precio),
                'subtotal': str(linea.subtotal),
                'observacion': linea.observacion,
                'estado': linea.estado

            })

        return Response({

            'mesa_id': mesa.id,
            'mesa': mesa.numero,
            'estado_mesa': mesa.estado,
            'comanda_activa': True,
            'comanda_id': comanda.id,
            'estado_comanda': comanda.estado,
            'fecha_apertura': comanda.fecha_apertura,
            'total': str(comanda.total),
            'platos': platos

        }, status=status.HTTP_200_OK)



# CATALOGO DE PLATOS PARA PEDIDOS



class CatalogoPedidosView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsAdminOrMozo
    ]

    def get(self, request):

        platos = Plato.objects.select_related(
            'categoria'
        ).filter(
            categoria__activo=True
        ).order_by(
            'categoria__orden_display',
            'nombre'
        )

        datos = []

        for plato in platos:

            datos.append({

                'plato_id': plato.id,

                'nombre': plato.nombre,

                'descripcion': plato.descripcion,

                'categoria': plato.categoria.nombre,

                'precio': str(plato.precio),

                'tiempo_preparacion_min': (
                    plato.tiempo_preparacion_min
                ),

                'disponible': plato.disponible,

                'imagen': (

                plato.imagen_url

                or (

                    request.build_absolute_uri(
                        plato.imagen.url
                    )

                    if plato.imagen else None

                )

)

            })

        return Response({

            'total_platos': len(datos),

            'platos': datos

        })



# TABLERO DE COCINA KDS


class TableroCocinaView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # 1. VALIDAR ROL DEL USUARIO

        autorizado = PerfilUsuario.objects.filter(
            usuario=request.user,
            rol='COCINERO',
            activo=True
        ).exists()

        if not autorizado:

            return Response(
                {'error': 'Solo el cocinero puede acceder al KDS.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. CONSULTAR PEDIDOS ACTIVOS

        lineas = LineaComanda.objects.filter(

            comanda__estado__in=[
                'EN_PREPARACION',
                'LISTA'
            ],

            estado__in=[
                'PENDIENTE',
                'EN_PREP',
                'LISTO'
            ]

        ).select_related(

            'comanda__mesa',
            'plato'

        ).order_by(

            'comanda__fecha_apertura',
            'id'

        )

        comandas = {}

        resumen = {
            'pendientes': 0,
            'en_preparacion': 0,
            'listos': 0
        }

        # 3. AGRUPAR PLATOS POR COMANDA

        for linea in lineas:

            comanda = linea.comanda

            if comanda.id not in comandas:

                comandas[comanda.id] = {

                    'comanda_id': comanda.id,

                    'mesa': comanda.mesa.numero,

                    'estado': comanda.estado,

                    'fecha_apertura': comanda.fecha_apertura,

                    'platos': []

                }

            comandas[comanda.id]['platos'].append({

                'linea_id': linea.id,

                'plato_id': linea.plato_id,

                'plato': linea.plato.nombre,

                'cantidad': linea.cantidad,

                'observacion': linea.observacion,

                'estado': linea.estado,

                'tiempo_estimado_min': (
                    linea.plato.tiempo_preparacion_min
                ),

                'fecha_inicio': (
                    linea.fecha_inicio_preparacion
                ),

                'fecha_fin': (
                    linea.fecha_fin_preparacion
                )

            })

            if linea.estado == 'PENDIENTE':

                resumen['pendientes'] += 1

            elif linea.estado == 'EN_PREP':

                resumen['en_preparacion'] += 1

            elif linea.estado == 'LISTO':

                resumen['listos'] += 1

        # 4. DEVOLVER INFORMACION

        return Response({

            'total_comandas': len(comandas),

            'resumen': resumen,

            'comandas': list(comandas.values())

        }, status=status.HTTP_200_OK)



# EDITAR Y ELIMINAR LINEAS DE COMANDA


class GestionLineaComandaView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsAdminOrMozo
    ]

    def patch(self, request, comanda_id, linea_id):

        return self.gestionar(
            request,
            comanda_id,
            linea_id,
            eliminar=False
        )

    def delete(self, request, comanda_id, linea_id):

        return self.gestionar(
            request,
            comanda_id,
            linea_id,
            eliminar=True
        )

    @transaction.atomic
    def gestionar(
        self,
        request,
        comanda_id,
        linea_id,
        eliminar
    ):

        # 1. CONSULTAR PERFIL

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True
        ).first()

        if not perfil:

            return Response(
                {'error': 'No tienes un perfil activo.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. BLOQUEAR LINEA Y COMANDA

        linea = get_object_or_404(
            LineaComanda.objects.select_for_update(),
            pk=linea_id,
            comanda_id=comanda_id
        )

        comanda = get_object_or_404(
            Comanda.objects.select_for_update(),
            pk=comanda_id
        )

        # 3. VALIDAR PROPIEDAD DE LA COMANDA

        if (
            perfil.rol == 'MOZO'
            and comanda.mozo_id != perfil.id
        ):

            return Response(
                {'error': 'No puedes modificar esta comanda.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 4. VALIDAR ESTADOS

        if (
            comanda.estado != 'ABIERTA'
            or linea.estado != 'PENDIENTE'
        ):

            return Response(
                {
                    'error': (
                        'No puedes modificar un pedido '
                        'que ya fue enviado a cocina.'
                    )
                },
                status=status.HTTP_409_CONFLICT
            )

        # 5. ELIMINAR PLATO

        if eliminar:

            linea.delete()

            mensaje = 'Plato eliminado correctamente.'

        else:

            # 6. VALIDAR NUEVA CANTIDAD Y OBSERVACION

            datos = {
                'plato_id': linea.plato_id,
                'cantidad': request.data.get(
                    'cantidad',
                    linea.cantidad
                )
            }

            if 'observacion' in request.data:

                datos['observacion'] = request.data[
                    'observacion'
                ]

            entrada = AgregarPlatoSerializer(data=datos)

            entrada.is_valid(raise_exception=True)

            nueva_cantidad = entrada.validated_data[
                'cantidad'
            ]

            observacion = entrada.validated_data.get(
                'observacion',
                linea.observacion
            )

            if nueva_cantidad < 1:

                return Response(
                    {'error': 'La cantidad debe ser mayor a cero.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            diferencia = nueva_cantidad - linea.cantidad

            # 7. VALIDAR STOCK SI AUMENTA LA CANTIDAD

            if diferencia > 0:

                plato = Plato.objects.select_for_update().get(pk=linea.plato_id)

                if not plato.disponible or not plato.categoria.activo:
                    return Response(
                        {'error': 'El plato no esta disponible.'},
                        status=status.HTTP_409_CONFLICT
                    )

                recetas = list(
                    RecetaInsumo.objects.filter(
                        plato_id=linea.plato_id
                    ).values(
                        'insumo_id',
                        'cantidad_por_porcion'
                    )
                )

                if not recetas:

                    return Response(
                        {'error': 'El plato no tiene receta.'},
                        status=status.HTTP_409_CONFLICT
                    )

                insumo_ids = {
                    receta['insumo_id']
                    for receta in recetas
                }

                # BLOQUEAR INSUMOS

                insumos = list(
                    Insumo.objects.select_for_update()
                    .filter(id__in=insumo_ids)
                    .order_by('id')
                )

                recetas_relacionadas = list(
                    RecetaInsumo.objects.filter(
                        insumo_id__in=insumo_ids
                    ).values(
                        'plato_id',
                        'insumo_id',
                        'cantidad_por_porcion'
                    )
                )

                platos_relacionados = {
                    receta['plato_id']
                    for receta in recetas_relacionadas
                }

                # CALCULAR CANTIDADES COMPROMETIDAS

                lineas_activas = LineaComanda.objects.filter(
                    comanda__estado__in=[
                        'ABIERTA',
                        'EN_PREPARACION',
                        'LISTA'
                    ],
                    plato_id__in=platos_relacionados
                ).order_by().values(
                    'plato_id'
                ).annotate(
                    unidades=Sum('cantidad')
                )

                unidades_por_plato = {
                    item['plato_id']: item['unidades']
                    for item in lineas_activas
                }

                comprometido = defaultdict(
                    lambda: Decimal('0')
                )

                for receta in recetas_relacionadas:

                    unidades = unidades_por_plato.get(
                        receta['plato_id'],
                        0
                    )

                    comprometido[receta['insumo_id']] += (
                        receta['cantidad_por_porcion']
                        * unidades
                    )

                # CALCULAR INSUMOS ADICIONALES

                requeridos = defaultdict(
                    lambda: Decimal('0')
                )

                for receta in recetas:

                    requeridos[receta['insumo_id']] += (
                        receta['cantidad_por_porcion']
                        * diferencia
                    )

                insuficientes = []

                for insumo in insumos:

                    disponible = (
                        insumo.stock_actual
                        - comprometido[insumo.id]
                    )

                    requerido = requeridos[insumo.id]

                    if disponible < requerido:

                        insuficientes.append({
                            'insumo': insumo.nombre,
                            'disponible': str(
                                max(disponible, Decimal('0'))
                            ),
                            'requerido_adicional': str(
                                requerido
                            )
                        })

                if insuficientes:

                    return Response(
                        {
                            'error': (
                                'Stock insuficiente para '
                                'aumentar la cantidad.'
                            ),
                            'insumos_insuficientes': (
                                insuficientes
                            )
                        },
                        status=status.HTTP_409_CONFLICT
                    )

            # 8. CONSERVAR EL PRECIO ORIGINAL DEL PEDIDO

            precio_unitario = (
                linea.subtotal / linea.cantidad
            )

            linea.cantidad = nueva_cantidad

            linea.observacion = observacion

            linea.subtotal = (
                precio_unitario * nueva_cantidad
            ).quantize(Decimal('0.01'))

            linea.save(
                update_fields=[
                    'cantidad',
                    'observacion',
                    'subtotal'
                ]
            )

            mensaje = 'Plato actualizado correctamente.'

        # 9. RECALCULAR TOTAL DE LA COMANDA

        total = LineaComanda.objects.filter(
            comanda_id=comanda.id
        ).aggregate(
            total=Sum('subtotal')
        )['total']

        comanda.total = (
            total or Decimal('0.00')
        ).quantize(Decimal('0.01'))

        comanda.save(
            update_fields=['total']
        )

        # 10. DEVOLVER RESULTADO

        return Response({

            'mensaje': mensaje,

            'comanda_id': comanda.id,

            'total_comanda': str(comanda.total)

        }, status=status.HTTP_200_OK)



# TABLERO DE CAJA Y COBROS


class TableroCajaView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # 1. IDENTIFICAR AL CAJERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True,
            rol='CAJERO'
        ).first()

        if not perfil:

            return Response(
                {'error': 'Solo el cajero puede acceder a este modulo.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. CONSULTAR CAJA ACTUAL

        caja = Caja.objects.filter(
            cajero_id=perfil.id,
            estado='ABIERTA'
        ).order_by(
            '-fecha_apertura',
            '-id'
        ).first()

        if not caja:

            return Response({

                'caja_abierta': False,
                'caja': None,
                'total_comandas': 0,
                'comandas': []

            }, status=status.HTTP_200_OK)

        # 3. CONSULTAR COMANDAS LISTAS

        comandas = Comanda.objects.filter(
            estado='LISTA'
        ).select_related(
            'mesa',
            'mozo__usuario'
        ).order_by(
            'fecha_apertura',
            'id'
        )

        resultados = []

        # 4. CONSTRUIR TICKETS

        for comanda in comandas:

            lineas = LineaComanda.objects.filter(
                comanda_id=comanda.id
            ).select_related(
                'plato'
            ).order_by('id')

            platos = []

            for linea in lineas:

                platos.append({

                    'linea_id': linea.id,

                    'plato': linea.plato.nombre,

                    'cantidad': linea.cantidad,

                    'precio_unitario': str(
                        (
                            linea.subtotal / linea.cantidad
                        ).quantize(Decimal('0.01'))
                    ),

                    'subtotal': str(linea.subtotal),

                    'observacion': linea.observacion

                })

            usuario_mozo = comanda.mozo.usuario

            resultados.append({

                'comanda_id': comanda.id,

                'mesa_id': comanda.mesa_id,

                'mesa': comanda.mesa.numero,

                'mozo': (
                    usuario_mozo.get_full_name()
                    or usuario_mozo.username
                ),

                'estado': comanda.estado,

                'fecha_apertura': comanda.fecha_apertura,

                'total': str(comanda.total),

                'platos': platos

            })

        # 5. DEVOLVER INFORMACION

        return Response({

            'caja_abierta': True,

            'caja': {

                'caja_id': caja.id,

                'turno': caja.turno,

                'estado': caja.estado,

                'saldo_inicial': str(caja.saldo_inicial),

                'fecha_apertura': caja.fecha_apertura

            },

            'total_comandas': len(resultados),

            'comandas': resultados

        }, status=status.HTTP_200_OK)



# RESUMEN Y ARQUEO DE TURNO


class ResumenTurnoCajaView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # 1. IDENTIFICAR AL CAJERO

        perfil = PerfilUsuario.objects.filter(
            usuario_id=request.user.id,
            activo=True,
            rol='CAJERO'
        ).first()

        if not perfil:

            return Response(
                {'error': 'Solo el cajero puede consultar su turno.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # 2. CONSULTAR TURNO ACTUAL

        cajas = Caja.objects.filter(
            cajero_id=perfil.id
        )

        caja = cajas.filter(
            estado='ABIERTA'
        ).order_by(
            '-fecha_apertura',
            '-id'
        ).first()

        # Si no existe una caja abierta,
        # mostrar el ultimo turno cerrado.

        if not caja:

            caja = cajas.filter(
                estado='CERRADA'
            ).order_by(
                '-fecha_cierre',
                '-id'
            ).first()

        if not caja:

            return Response({

                'caja_abierta': False,
                'caja': None,
                'resumen': None,
                'ventas_por_metodo': [],
                'operaciones': []

            })

        # 3. CONSULTAR PAGOS DEL TURNO

        pagos = Pago.objects.filter(
            caja_id=caja.id
        ).select_related(
            'comanda__mesa'
        ).order_by(
            '-fecha_pago',
            '-id'
        )

        cero = Decimal('0.00')

        total_ventas = cero

        ventas_efectivo = cero

        ventas_digitales = cero

        total_recibido = cero

        total_vuelto = cero

        metodos = {

            metodo: {
                'operaciones': 0,
                'total': cero
            }

            for metodo in [
                'EFECTIVO',
                'TARJETA',
                'YAPE',
                'PLIN'
            ]

        }

        operaciones = []

        # 4. CALCULAR VENTAS NETAS

        for pago in pagos:

            venta_neta = pago.monto - pago.vuelto

            metodo = pago.metodo.strip().upper()

            total_ventas += venta_neta

            total_recibido += pago.monto

            total_vuelto += pago.vuelto

            if metodo == 'EFECTIVO':

                ventas_efectivo += venta_neta

            else:

                ventas_digitales += venta_neta

            if metodo not in metodos:

                metodos[metodo] = {
                    'operaciones': 0,
                    'total': cero
                }

            metodos[metodo]['operaciones'] += 1

            metodos[metodo]['total'] += venta_neta

            operaciones.append({

                'pago_id': pago.id,

                'comanda_id': pago.comanda_id,

                'mesa': pago.comanda.mesa.numero,

                'metodo': metodo,

                'monto': str(pago.monto),

                'vuelto': str(pago.vuelto),

                'venta_neta': str(venta_neta),

                'referencia': pago.referencia,

                'fecha_pago': pago.fecha_pago

            })

        # 5. CALCULAR EFECTIVO ESPERADO

        efectivo_esperado = (
            caja.saldo_inicial + ventas_efectivo
        )

        diferencia = None

        if caja.saldo_final is not None:

            diferencia = (
                caja.saldo_final - efectivo_esperado
            )

        # 6. ORGANIZAR METODOS DE PAGO

        ventas_por_metodo = []

        for metodo, datos in metodos.items():

            ventas_por_metodo.append({

                'metodo': metodo,

                'operaciones': datos['operaciones'],

                'total': str(datos['total'])

            })

        # 7. DEVOLVER RESUMEN

        return Response({

            'caja_abierta': caja.estado == 'ABIERTA',

            'caja': {

                'caja_id': caja.id,

                'turno': caja.turno,

                'estado': caja.estado,

                'fecha_apertura': caja.fecha_apertura,

                'fecha_cierre': caja.fecha_cierre

            },

            'resumen': {

                'saldo_inicial': str(caja.saldo_inicial),

                'total_ventas': str(total_ventas),

                'ventas_efectivo': str(ventas_efectivo),

                'ventas_digitales': str(ventas_digitales),

                'total_recibido': str(total_recibido),

                'total_vuelto': str(total_vuelto),

                'cantidad_operaciones': len(operaciones),

                'efectivo_esperado': str(efectivo_esperado),

                'saldo_final': (
                    str(caja.saldo_final)
                    if caja.saldo_final is not None
                    else None
                ),

                'diferencia': (
                    str(diferencia)
                    if diferencia is not None
                    else None
                )

            },

            'ventas_por_metodo': ventas_por_metodo,

            'operaciones': operaciones

        }, status=status.HTTP_200_OK)



# PERMISO EXCLUSIVO DEL ADMINISTRADOR


class EsAdministradorMenu(BasePermission):

    message = 'Solo el administrador puede gestionar el menu.'

    def has_permission(self, request, view):

        return (
            request.user.is_authenticated
            and PerfilUsuario.objects.filter(
                usuario_id=request.user.id,
                rol='ADMIN',
                activo=True
            ).exists()
        )



# LISTAR Y REGISTRAR CATEGORIAS


class CategoriasAdminView(generics.ListCreateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = CategoriaAdminSerializer

    pagination_class = None

    queryset = Categoria.objects.all().order_by(
        'orden_display',
        'nombre'
    )


# CONSULTAR Y EDITAR CATEGORIA


class CategoriaDetalleAdminView(
    generics.RetrieveUpdateAPIView
):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = CategoriaAdminSerializer

    queryset = Categoria.objects.all()



# LISTAR Y REGISTRAR PLATOS


class PlatosAdminView(generics.ListCreateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = PlatoAdminSerializer

    parser_classes = [
        JSONParser,
        MultiPartParser,
        FormParser
    ]

    pagination_class = None

    queryset = Plato.objects.select_related(
        'categoria'
    ).all().order_by(
        'categoria__orden_display',
        'nombre'
    )



# CONSULTAR Y EDITAR PLATO


class PlatoDetalleAdminView(
    generics.RetrieveUpdateAPIView
):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = PlatoAdminSerializer

    parser_classes = [
        JSONParser,
        MultiPartParser,
        FormParser
    ]

    queryset = Plato.objects.select_related(
        'categoria'
    ).all()



# ADMINISTRACION DE UNIDADES


class UnidadesAdminView(generics.ListCreateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = UnidadAdminSerializer

    pagination_class = None

    queryset = Unidad.objects.all().order_by(
        'nombre'
    )


class UnidadDetalleAdminView(
    generics.RetrieveUpdateAPIView
):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = UnidadAdminSerializer

    queryset = Unidad.objects.all()



# ADMINISTRACION DE INSUMOS


class InsumosAdminView(generics.ListCreateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = InsumoAdminSerializer

    pagination_class = None

    queryset = Insumo.objects.select_related(
        'unidad'
    ).all().order_by('nombre')


class InsumoDetalleAdminView(
    generics.RetrieveUpdateAPIView
):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = InsumoAdminSerializer

    def get_queryset(self):

        if self.request.method in ['PATCH', 'PUT']:

            return Insumo.objects.select_for_update()

        return Insumo.objects.select_related(
            'unidad'
        )

    @transaction.atomic
    def update(self, request, *args, **kwargs):

        return super().update(
            request,
            *args,
            **kwargs
        )



# AJUSTAR EXISTENCIAS DE UN INSUMO


class AjustarStockInsumoView(APIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    @transaction.atomic
    def post(self, request, pk):

        entrada = AjusteStockSerializer(
            data=request.data
        )

        entrada.is_valid(raise_exception=True)

        tipo = entrada.validated_data['tipo']

        cantidad = entrada.validated_data['cantidad']

        insumo = get_object_or_404(
            Insumo.objects.select_for_update(),
            pk=pk
        )

        stock_anterior = insumo.stock_actual

        comprometidos = calcular_stock_comprometido()

        comprometido = comprometidos.get(
            insumo.id,
            Decimal('0')
        )

        # CALCULAR NUEVO STOCK

        if tipo == 'ENTRADA':

            nuevo_stock = stock_anterior + cantidad

        else:

            nuevo_stock = stock_anterior - cantidad

            if nuevo_stock < 0:

                return Response(
                    {
                        'error': (
                            'No existe stock suficiente '
                            'para realizar la salida.'
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

            if nuevo_stock < comprometido:

                return Response(
                    {
                        'error': (
                            'La salida afecta el stock '
                            'comprometido en comandas activas.'
                        )
                    },
                    status=status.HTTP_409_CONFLICT
                )

        if nuevo_stock > Decimal('99999999.999'):

            return Response(
                {'error': 'El stock supera el limite permitido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # ACTUALIZAR STOCK FISICO

        insumo.stock_actual = nuevo_stock

        insumo.save(
            update_fields=['stock_actual']
        )

        # DESACTIVAR PLATOS SIN INSUMOS SUFICIENTES

        platos_afectados = RecetaInsumo.objects.filter(
            insumo_id=insumo.id,
            cantidad_por_porcion__gt=nuevo_stock
        ).values_list(
            'plato_id',
            flat=True
        )

        desactivados = Plato.objects.filter(
            id__in=platos_afectados,
            disponible=True
        ).update(
            disponible=False
        )

        return Response({

            'mensaje': 'Stock actualizado correctamente.',

            'insumo_id': insumo.id,

            'stock_anterior': str(stock_anterior),

            'stock_actual': str(nuevo_stock),

            'stock_comprometido': str(comprometido),

            'platos_desactivados': desactivados

        }, status=status.HTTP_200_OK)




# ADMINISTRACION DE RECETAS


class RecetaAdminView(APIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    def tiene_comandas_activas(self, plato_id):

        return LineaComanda.objects.filter(
            plato_id=plato_id,
            comanda__estado__in=[
                'ABIERTA',
                'EN_PREPARACION',
                'LISTA'
            ]
        ).exists()

    # ======================================
    # CONSTRUIR RESPUESTA DE LA RECETA
    # ======================================

    def datos_receta(self, plato):

        recetas = RecetaInsumo.objects.filter(
            plato_id=plato.id
        ).select_related(
            'insumo__unidad'
        ).order_by(
            'insumo__nombre'
        )

        ingredientes = []

        costo_total = Decimal('0.00')

        for receta in recetas:

            insumo = receta.insumo

            costo = (
                receta.cantidad_por_porcion
                * insumo.costo_unitario
            )

            costo_total += costo

            ingredientes.append({

                'receta_id': receta.id,

                'insumo_id': insumo.id,

                'nombre': insumo.nombre,

                'unidad': insumo.unidad.abreviatura,

                'cantidad_por_porcion': str(
                    receta.cantidad_por_porcion
                ),

                'costo_unitario': str(
                    insumo.costo_unitario
                ),

                'stock_actual': str(
                    insumo.stock_actual
                ),

                'costo_por_porcion': str(
                    costo.quantize(Decimal('0.01'))
                )

            })

        utilidad = plato.precio - costo_total

        margen = (

            utilidad / plato.precio * 100

            if plato.precio > 0

            else Decimal('0')

        )

        return {

            'plato_id': plato.id,

            'plato': plato.nombre,

            'precio_venta': str(plato.precio),

            'disponible': plato.disponible,

            'modificable': not self.tiene_comandas_activas(
                plato.id
            ),

            'ingredientes': ingredientes,

            'total_ingredientes': len(ingredientes),

            'costo_total': str(
                costo_total.quantize(Decimal('0.01'))
            ),

            'utilidad_estimada': str(
                utilidad.quantize(Decimal('0.01'))
            ),

            'margen_porcentual': str(
                margen.quantize(Decimal('0.01'))
            )

        }

    # ======================================
    # CONSULTAR RECETA
    # ======================================

    def get(self, request, plato_id):

        plato = get_object_or_404(
            Plato,
            pk=plato_id
        )

        return Response(
            self.datos_receta(plato)
        )

    # ======================================
    # GUARDAR RECETA COMPLETA
    # ======================================

    @transaction.atomic
    def put(self, request, plato_id):

        entrada = GuardarRecetaSerializer(
            data=request.data
        )

        entrada.is_valid(
            raise_exception=True
        )

        plato = get_object_or_404(
            Plato.objects.select_for_update(),
            pk=plato_id
        )

        # PROTEGER COMANDAS ACTIVAS

        if self.tiene_comandas_activas(plato.id):

            return Response(

                {
                    'error': (
                        'No se puede modificar la receta. '
                        'El plato pertenece a una comanda activa.'
                    )
                },

                status=status.HTTP_409_CONFLICT

            )

        ingredientes = entrada.validated_data[
            'ingredientes'
        ]

        insumo_ids = [
            item['insumo_id']
            for item in ingredientes
        ]

        insumos_existentes = set(

            Insumo.objects.filter(
                id__in=insumo_ids
            ).values_list(
                'id',
                flat=True
            )

        )

        # VALIDAR EXISTENCIA DE TODOS LOS INSUMOS

        if set(insumo_ids) != insumos_existentes:

            return Response(

                {'error': 'Uno o mas insumos no existen.'},

                status=status.HTTP_400_BAD_REQUEST

            )

        # COMPARAR RECETA ANTERIOR CON LA NUEVA

        receta_anterior = {

            receta.insumo_id:
                receta.cantidad_por_porcion

            for receta in RecetaInsumo.objects.filter(
                plato_id=plato.id
            )

        }

        receta_nueva = {

            item['insumo_id']:
                item['cantidad_por_porcion']

            for item in ingredientes

        }

        if receta_anterior != receta_nueva:

            # REEMPLAZAR INGREDIENTES

            RecetaInsumo.objects.filter(
                plato_id=plato.id
            ).delete()

            for item in ingredientes:

                RecetaInsumo.objects.create(

                    plato_id=plato.id,

                    insumo_id=item['insumo_id'],

                    cantidad_por_porcion=(
                        item['cantidad_por_porcion']
                    )

                )

            # REVALIDAR DISPONIBILIDAD ANTES DE VENDER

            plato.disponible = False

            plato.save(
                update_fields=['disponible']
            )

        resultado = self.datos_receta(plato)

        resultado['mensaje'] = (
            'Receta guardada correctamente.'
        )

        return Response(
            resultado,
            status=status.HTTP_200_OK
        )



# DASHBOARD ADMINISTRATIVO


class DashboardAdminView(APIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    def get(self, request):

        # 1. DEFINIR FECHAS EN HORARIO DE PERU

        zona = ZoneInfo('America/Lima')

        ahora = timezone.now().astimezone(zona)

        hoy = ahora.date()

        primer_dia = hoy - timedelta(days=6)

        inicio_hoy = datetime.combine(
            hoy,
            time.min,
            tzinfo=zona
        )

        fin_hoy = inicio_hoy + timedelta(days=1)

        inicio_semana = datetime.combine(
            primer_dia,
            time.min,
            tzinfo=zona
        )

        cero = Decimal('0.00')

        # 2. CONSULTAR PAGOS DE LOS ULTIMOS 7 DIAS

        pagos = Pago.objects.filter(
            fecha_pago__gte=inicio_semana,
            fecha_pago__lt=fin_hoy
        ).values(
            'comanda_id',
            'metodo',
            'monto',
            'vuelto',
            'fecha_pago'
        )

        ventas_diarias = {

            primer_dia + timedelta(days=i): cero

            for i in range(7)

        }

        ventas_metodos = {

            'EFECTIVO': cero,
            'TARJETA': cero,
            'YAPE': cero,
            'PLIN': cero

        }

        ventas_hoy = cero

        operaciones_hoy = 0

        comandas_cobradas = set()

        for pago in pagos:

            fecha = pago['fecha_pago'].astimezone(
                zona
            ).date()

            venta = pago['monto'] - pago['vuelto']

            ventas_diarias[fecha] += venta

            if fecha == hoy:

                ventas_hoy += venta

                operaciones_hoy += 1

                comandas_cobradas.add(
                    pago['comanda_id']
                )

                metodo = pago['metodo'].strip().upper()

                ventas_metodos[metodo] = (
                    ventas_metodos.get(metodo, cero)
                    + venta
                )

        ticket_promedio = (

            ventas_hoy / len(comandas_cobradas)

            if comandas_cobradas else cero

        )

        # 3. ESTADO DE LAS MESAS

        estados_mesas = {

            'LIBRE': 0,
            'OCUPADA': 0,
            'RESERVADA': 0,
            'LIMPIEZA': 0

        }

        resumen_mesas = Mesa.objects.order_by().values(
            'estado'
        ).annotate(
            cantidad=Count('id')
        )

        for item in resumen_mesas:

            estados_mesas[item['estado']] = (
                item['cantidad']
            )

        total_mesas = sum(
            estados_mesas.values()
        )

        ocupacion = (

            estados_mesas['OCUPADA']
            / total_mesas * 100

            if total_mesas else 0

        )

        # 4. ESTADO DE LAS COMANDAS

        estados_comandas = {

            'ABIERTA': 0,
            'EN_PREPARACION': 0,
            'LISTA': 0

        }

        resumen_comandas = Comanda.objects.filter(
            estado__in=estados_comandas.keys()
        ).order_by().values(
            'estado'
        ).annotate(
            cantidad=Count('id')
        )

        for item in resumen_comandas:

            estados_comandas[item['estado']] = (
                item['cantidad']
            )

        # 5. ALERTAS DE INVENTARIO

        insumos_criticos = Insumo.objects.filter(
            stock_actual__lte=F('stock_minimo')
        ).select_related(
            'unidad'
        ).order_by(
            'stock_actual',
            'nombre'
        )

        alertas = []

        for insumo in insumos_criticos:

            alertas.append({

                'insumo_id': insumo.id,

                'nombre': insumo.nombre,

                'stock_actual': str(
                    insumo.stock_actual
                ),

                'stock_minimo': str(
                    insumo.stock_minimo
                ),

                'unidad': insumo.unidad.abreviatura,

                'estado': (

                    'AGOTADO'

                    if insumo.stock_actual <= 0

                    else 'BAJO'

                )

            })

        # 6. RANKING DE PLATOS VENDIDOS HOY

        pagos_hoy = Pago.objects.filter(
            fecha_pago__gte=inicio_hoy,
            fecha_pago__lt=fin_hoy
        )

        ranking = LineaComanda.objects.filter(

            comanda__estado='COBRADA',

            comanda_id__in=pagos_hoy.values(
                'comanda_id'
            )

        ).values(

            'plato_id',
            'plato__nombre'

        ).annotate(

            unidades=Sum('cantidad'),

            ingresos=Sum('subtotal')

        ).order_by(

            '-unidades',
            'plato__nombre'

        )[:5]

        top_platos = []

        for item in ranking:

            top_platos.append({

                'plato_id': item['plato_id'],

                'nombre': item['plato__nombre'],

                'unidades': item['unidades'],

                'ingresos': str(
                    item['ingresos'] or cero
                )

            })

        # 7. ULTIMAS OPERACIONES DEL DIA

        ultimos_pagos = pagos_hoy.select_related(
            'comanda__mesa'
        ).order_by(
            '-fecha_pago',
            '-id'
        )[:8]

        operaciones = []

        for pago in ultimos_pagos:

            operaciones.append({

                'pago_id': pago.id,

                'comanda_id': pago.comanda_id,

                'mesa': pago.comanda.mesa.numero,

                'metodo': pago.metodo,

                'total': str(
                    pago.monto - pago.vuelto
                ),

                'fecha_pago': pago.fecha_pago

            })

        # 8. CAJAS ABIERTAS

        cajas_abiertas = Caja.objects.filter(
            estado='ABIERTA'
        ).count()

        # 9. DEVOLVER DASHBOARD

        return Response({

            'fecha': hoy.isoformat(),

            'fecha_actualizacion': ahora,

            'resumen': {

                'ventas_hoy': str(ventas_hoy),

                'ventas_ultimos_7_dias': str(
                    sum(ventas_diarias.values(), cero)
                ),

                'operaciones_hoy': operaciones_hoy,

                'comandas_cobradas': len(
                    comandas_cobradas
                ),

                'ticket_promedio': str(
                    ticket_promedio.quantize(
                        Decimal('0.01')
                    )
                ),

                'mesas_totales': total_mesas,

                'mesas_ocupadas': estados_mesas[
                    'OCUPADA'
                ],

                'porcentaje_ocupacion': round(
                    ocupacion, 2
                ),

                'comandas_activas': sum(
                    estados_comandas.values()
                ),

                'insumos_criticos': len(alertas),

                'cajas_abiertas': cajas_abiertas

            },

            'mesas': estados_mesas,

            'comandas': estados_comandas,

            'ventas_diarias': [

                {
                    'fecha': fecha.isoformat(),
                    'total': str(total)
                }

                for fecha, total in ventas_diarias.items()

            ],

            'ventas_por_metodo': [

                {
                    'metodo': metodo,
                    'total': str(total)
                }

                for metodo, total in ventas_metodos.items()

            ],

            'ranking': top_platos,

            'alertas_inventario': alertas,

            'ultimas_operaciones': operaciones

        }, status=status.HTTP_200_OK)



# HISTORIAL DE TURNOS PARA REPORTES


class HistorialTurnosAdminView(APIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    def get(self, request):

        cajas = Caja.objects.select_related(
            'cajero__usuario'
        ).order_by(
            '-fecha_apertura',
            '-id'
        )

        resultados = []

        for caja in cajas:

            usuario = caja.cajero.usuario

            resultados.append({

                'caja_id': caja.id,

                'turno': caja.turno,

                'estado': caja.estado,

                'cajero': (
                    usuario.get_full_name()
                    or usuario.username
                ),

                'fecha_apertura': caja.fecha_apertura,

                'fecha_cierre': caja.fecha_cierre,

                'saldo_inicial': str(caja.saldo_inicial),

                'saldo_final': (
                    str(caja.saldo_final)
                    if caja.saldo_final is not None
                    else None
                )

            })

        return Response({

            'total_turnos': len(resultados),

            'turnos': resultados

        }, status=status.HTTP_200_OK)




# INFORMACION ADMINISTRATIVA DEL USUARIO


def datos_usuario_admin(perfil, administrador):

    usuario = perfil.usuario

    es_propio = usuario.id == administrador.id

    protegido = (

        not es_propio

        and (

            usuario.is_superuser

            or (

                perfil.rol == 'ADMIN'

                and not administrador.is_superuser

            )

        )

    )

    return {

        'id': perfil.id,

        'usuario_id': usuario.id,

        'username': usuario.username,

        'first_name': usuario.first_name,

        'last_name': usuario.last_name,

        'nombre': usuario.get_full_name(),

        'email': usuario.email,

        'dni': perfil.dni,

        'rol': perfil.rol,

        'activo': perfil.activo and usuario.is_active,

        'fecha_registro': usuario.date_joined,

        'es_propio': es_propio,

        'protegido': protegido

    }


# LISTAR Y REGISTRAR USUARIOS


class UsuariosAdminView(APIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    def get(self, request):

        perfiles = PerfilUsuario.objects.select_related(
            'usuario'
        ).order_by(
            'usuario__username'
        )

        usuarios = [

            datos_usuario_admin(perfil, request.user)

            for perfil in perfiles

        ]

        return Response({

            'total': len(usuarios),

            'puede_gestionar_admin': request.user.is_superuser,

            'usuarios': usuarios

        })

    def post(self, request):

        try:

            with transaction.atomic():

                serializer = UsuarioAdminSerializer(

                    data=request.data,

                    context={'request': request}

                )

                serializer.is_valid(
                    raise_exception=True
                )

                perfil = serializer.save()

                datos = datos_usuario_admin(
                    perfil,
                    request.user
                )

            return Response(
                datos,
                status=status.HTTP_201_CREATED
            )

        except IntegrityError:

            return Response(

                {
                    'error': (
                        'No se pudo registrar el usuario. '
                        'Verifique que los datos no esten duplicados.'
                    )
                },

                status=status.HTTP_409_CONFLICT

            )



# EDITAR USUARIO


class UsuarioDetalleAdminView(APIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    def patch(self, request, pk):

        try:

            with transaction.atomic():

                perfil = get_object_or_404(

                    PerfilUsuario.objects.select_for_update(),

                    pk=pk

                )

                serializer = UsuarioAdminSerializer(

                    instance=perfil,

                    data=request.data,

                    partial=True,

                    context={'request': request}

                )

                serializer.is_valid(
                    raise_exception=True
                )

                perfil = serializer.save()

                datos = datos_usuario_admin(
                    perfil,
                    request.user
                )

            return Response(datos)

        except IntegrityError:

            return Response(

                {
                    'error': (
                        'No se pudo actualizar el usuario. '
                        'Verifique los datos registrados.'
                    )
                },

                status=status.HTTP_409_CONFLICT

            )



# ADMINISTRACION DE ZONAS


class ZonasAdminView(generics.ListCreateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = ZonaAdminSerializer

    pagination_class = None

    queryset = Zona.objects.all().order_by('nombre')


class ZonaDetalleAdminView(generics.RetrieveUpdateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = ZonaAdminSerializer

    queryset = Zona.objects.all()

    http_method_names = ['get', 'patch', 'head', 'options']



# ADMINISTRACION DE MESAS


class MesasAdminView(generics.ListCreateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = MesaAdminSerializer

    pagination_class = None

    queryset = Mesa.objects.select_related(
        'zona'
    ).order_by('numero')


class MesaDetalleAdminView(generics.RetrieveUpdateAPIView):

    permission_classes = [
        IsAuthenticated,
        EsAdministradorMenu
    ]

    serializer_class = MesaAdminSerializer

    http_method_names = ['get', 'patch', 'head', 'options']

    def get_queryset(self):

        if self.request.method == 'PATCH':

            return Mesa.objects.select_for_update()

        return Mesa.objects.select_related('zona')

    @transaction.atomic
    def update(self, request, *args, **kwargs):

        return super().update(
            request,
            *args,
            **kwargs
        )



