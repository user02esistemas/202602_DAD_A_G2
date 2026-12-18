
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import serializers

from core.models import (
    AuthUser,
    PerfilUsuario,
    Comanda,
    Caja
)


# ==========================================
# REGISTRO Y EDICION DE USUARIOS
# ==========================================

class UsuarioAdminSerializer(serializers.Serializer):

    username = serializers.RegexField(
        regex=r'^[A-Za-z0-9_.@+-]+$',
        max_length=150
    )

    first_name = serializers.CharField(
        max_length=150
    )

    last_name = serializers.CharField(
        max_length=150
    )

    email = serializers.EmailField(
        max_length=254,
        required=False,
        allow_blank=True
    )

    dni = serializers.RegexField(
        regex=r'^[0-9]{8}$'
    )

    rol = serializers.ChoiceField(
        choices=PerfilUsuario.ROL_CHOICES
    )

    activo = serializers.BooleanField(
        required=False,
        default=True
    )

    password = serializers.CharField(
        write_only=True,
        required=False,
        min_length=8,
        max_length=128,
        trim_whitespace=False
    )

    def validate(self, attrs):

        perfil = self.instance

        usuario = perfil.usuario if perfil else None

        administrador = self.context['request'].user

        # VALIDAR NOMBRE DE USUARIO

        if 'username' in attrs:

            consulta = AuthUser.objects.filter(
                username__iexact=attrs['username']
            )

            if usuario:
                consulta = consulta.exclude(pk=usuario.pk)

            if consulta.exists():

                raise serializers.ValidationError({
                    'username': 'El nombre de usuario ya existe.'
                })

        # VALIDAR DNI

        if 'dni' in attrs:

            consulta = PerfilUsuario.objects.filter(
                dni=attrs['dni']
            )

            if perfil:
                consulta = consulta.exclude(pk=perfil.pk)

            if consulta.exists():

                raise serializers.ValidationError({
                    'dni': 'El DNI ya esta registrado.'
                })

        # PROTEGER CUENTAS ADMINISTRATIVAS

        if perfil:

            es_propio = usuario.id == administrador.id

            if usuario.is_superuser and not es_propio:

                raise serializers.ValidationError(
                    'Esta cuenta de superusuario esta protegida.'
                )

            if (
                perfil.rol == 'ADMIN'
                and not es_propio
                and not administrador.is_superuser
            ):

                raise serializers.ValidationError(
                    'No puede modificar otra cuenta administrativa.'
                )

            nuevo_rol = attrs.get('rol', perfil.rol)

            nuevo_activo = attrs.get(
                'activo',
                perfil.activo and usuario.is_active
            )

            if es_propio:

                if (
                    nuevo_rol != perfil.rol
                    or not nuevo_activo
                ):

                    raise serializers.ValidationError(
                        'No puede cambiar su propio rol '
                        'ni desactivar su cuenta.'
                    )

            cambia_rol = nuevo_rol != perfil.rol

            if (
                nuevo_rol == 'ADMIN'
                and cambia_rol
                and not administrador.is_superuser
            ):

                raise serializers.ValidationError({
                    'rol': 'Solo el superusuario puede asignar ADMIN.'
                })

            # PROTEGER OPERACIONES ACTIVAS

            if cambia_rol or not nuevo_activo:

                tiene_comandas = Comanda.objects.filter(
                    mozo_id=perfil.id,
                    estado__in=[
                        'ABIERTA',
                        'EN_PREPARACION',
                        'LISTA'
                    ]
                ).exists()

                tiene_caja = Caja.objects.filter(
                    cajero_id=perfil.id,
                    estado='ABIERTA'
                ).exists()

                if tiene_comandas or tiene_caja:

                    raise serializers.ValidationError(
                        'El trabajador tiene comandas activas '
                        'o una caja abierta.'
                    )

        else:

            if (
                attrs.get('rol') == 'ADMIN'
                and not administrador.is_superuser
            ):

                raise serializers.ValidationError({
                    'rol': 'Solo el superusuario puede crear administradores.'
                })

            if not attrs.get('password'):

                raise serializers.ValidationError({
                    'password': 'La contraseña es obligatoria.'
                })

        # VALIDAR CONTRASENA CON DJANGO

        if 'password' in attrs:

            candidato = AuthUser(

                username=attrs.get(
                    'username',
                    usuario.username if usuario else ''
                ),

                first_name=attrs.get(
                    'first_name',
                    usuario.first_name if usuario else ''
                ),

                last_name=attrs.get(
                    'last_name',
                    usuario.last_name if usuario else ''
                ),

                email=attrs.get(
                    'email',
                    usuario.email if usuario else ''
                )

            )

            try:

                validate_password(
                    attrs['password'],
                    user=candidato
                )

            except DjangoValidationError as error:

                raise serializers.ValidationError({
                    'password': error.messages
                })

        return attrs

    # ======================================
    # CREAR USUARIO Y PERFIL
    # ======================================

    def create(self, validated_data):

        usuario = AuthUser.objects.create_user(

            username=validated_data['username'],

            password=validated_data['password'],

            first_name=validated_data['first_name'],

            last_name=validated_data['last_name'],

            email=validated_data.get('email', ''),

            is_active=validated_data.get('activo', True),

            is_staff=False,

            is_superuser=False

        )

        perfil = PerfilUsuario.objects.create(

            usuario=usuario,

            dni=validated_data['dni'],

            rol=validated_data['rol'],

            activo=validated_data.get('activo', True)

        )

        return perfil

    # ======================================
    # ACTUALIZAR USUARIO Y PERFIL
    # ======================================

    def update(self, instance, validated_data):

        usuario = instance.usuario

        campos_usuario = []

        campos_perfil = []

        for campo in [
            'username',
            'first_name',
            'last_name',
            'email'
        ]:

            if campo in validated_data:

                setattr(
                    usuario,
                    campo,
                    validated_data[campo]
                )

                campos_usuario.append(campo)

        if 'password' in validated_data:

            usuario.set_password(
                validated_data['password']
            )

            campos_usuario.append('password')

        if 'activo' in validated_data:

            usuario.is_active = validated_data['activo']

            instance.activo = validated_data['activo']

            campos_usuario.append('is_active')

            campos_perfil.append('activo')

        for campo in ['dni', 'rol']:

            if campo in validated_data:

                setattr(
                    instance,
                    campo,
                    validated_data[campo]
                )

                campos_perfil.append(campo)

        if campos_usuario:

            usuario.save(
                update_fields=campos_usuario
            )

        if campos_perfil:

            instance.save(
                update_fields=campos_perfil
            )

        return instance


