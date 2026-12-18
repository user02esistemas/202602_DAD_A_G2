
from collections import defaultdict
from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers

from core.models import (
    Unidad,
    Insumo,
    RecetaInsumo,
    LineaComanda
)



# CALCULAR STOCK COMPROMETIDO


def calcular_stock_comprometido():

    lineas = LineaComanda.objects.filter(
        comanda__estado__in=[
            'ABIERTA',
            'EN_PREPARACION',
            'LISTA'
        ]
    ).order_by().values('plato_id').annotate(
        unidades=Sum('cantidad')
    )

    unidades_por_plato = {
        linea['plato_id']: linea['unidades']
        for linea in lineas
    }

    recetas = RecetaInsumo.objects.filter(
        plato_id__in=unidades_por_plato.keys()
    ).values(
        'plato_id',
        'insumo_id',
        'cantidad_por_porcion'
    )

    comprometidos = defaultdict(
        lambda: Decimal('0')
    )

    for receta in recetas:

        comprometidos[receta['insumo_id']] += (
            receta['cantidad_por_porcion']
            * unidades_por_plato[receta['plato_id']]
        )

    return dict(comprometidos)



# SERIALIZADOR DE UNIDADES


class UnidadAdminSerializer(serializers.ModelSerializer):

    class Meta:

        model = Unidad

        fields = [
            'id',
            'nombre',
            'abreviatura',
            'es_base'
        ]

    def validate_nombre(self, valor):

        valor = valor.strip()

        consulta = Unidad.objects.filter(
            nombre__iexact=valor
        )

        if self.instance:
            consulta = consulta.exclude(
                pk=self.instance.pk
            )

        if consulta.exists():

            raise serializers.ValidationError(
                'Ya existe una unidad con ese nombre.'
            )

        return valor

    def validate_abreviatura(self, valor):

        valor = valor.strip()

        consulta = Unidad.objects.filter(
            abreviatura__iexact=valor
        )

        if self.instance:
            consulta = consulta.exclude(
                pk=self.instance.pk
            )

        if consulta.exists():

            raise serializers.ValidationError(
                'La abreviatura ya existe.'
            )

        return valor


# SERIALIZADOR DE INSUMOS


class InsumoAdminSerializer(serializers.ModelSerializer):

    unidad_nombre = serializers.CharField(
        source='unidad.nombre',
        read_only=True
    )

    abreviatura = serializers.CharField(
        source='unidad.abreviatura',
        read_only=True
    )

    stock_actual = serializers.DecimalField(
    max_digits=11,
    decimal_places=3,
    min_value=Decimal('0'),
    required=False
    )

    stock_minimo = serializers.DecimalField(
        max_digits=11,
        decimal_places=3,
        min_value=Decimal('0')
    )

    costo_unitario = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal('0')
    )

    stock_comprometido = serializers.SerializerMethodField()

    stock_disponible = serializers.SerializerMethodField()

    estado_stock = serializers.SerializerMethodField()

    class Meta:

        model = Insumo

        fields = [
            'id',
            'nombre',
            'unidad',
            'unidad_nombre',
            'abreviatura',
            'stock_actual',
            'stock_minimo',
            'costo_unitario',
            'stock_comprometido',
            'stock_disponible',
            'estado_stock'
        ]

    def get_comprometido(self, obj):

        if 'comprometidos' not in self.context:

            self.context['comprometidos'] = (
                calcular_stock_comprometido()
            )

        return self.context['comprometidos'].get(
            obj.id,
            Decimal('0')
        )

    def get_stock_comprometido(self, obj):

        return str(self.get_comprometido(obj))

    def get_stock_disponible(self, obj):

        return str(
            obj.stock_actual -
            self.get_comprometido(obj)
        )

    def get_estado_stock(self, obj):

        if obj.stock_actual <= 0:
            return 'AGOTADO'

        if obj.stock_actual <= obj.stock_minimo:
            return 'BAJO'

        return 'NORMAL'

    def validate_nombre(self, valor):

        valor = valor.strip()

        consulta = Insumo.objects.filter(
            nombre__iexact=valor
        )

        if self.instance:
            consulta = consulta.exclude(
                pk=self.instance.pk
            )

        if consulta.exists():

            raise serializers.ValidationError(
                'Ya existe un insumo con ese nombre.'
            )

        return valor

    def validate_stock_actual(self, valor):

        if self.instance:

            raise serializers.ValidationError(
                'Utilice la opcion de ajuste de stock.'
            )

        return valor

    def validate_unidad(self, valor):

        if (
            self.instance
            and self.instance.unidad_id != valor.id
        ):

            raise serializers.ValidationError(
                'No se puede cambiar la unidad de un '
                'insumo existente sin convertir sus cantidades.'
            )

        return valor



# SERIALIZADOR DE AJUSTES DE STOCK


class AjusteStockSerializer(serializers.Serializer):

    tipo = serializers.ChoiceField(
        choices=['ENTRADA', 'SALIDA']
    )

    cantidad = serializers.DecimalField(
        max_digits=11,
        decimal_places=3,
        min_value=Decimal('0.001')
    )
