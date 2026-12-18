
from decimal import Decimal

from django.db import transaction

from rest_framework import serializers

from core.models import (
    Categoria,
    Plato,
    RecetaInsumo
)


# SERIALIZADOR DE CATEGORIAS


class CategoriaAdminSerializer(serializers.ModelSerializer):

    orden_display = serializers.IntegerField(
        min_value=0,
        max_value=2147483647
    )

    class Meta:

        model = Categoria

        fields = [
            'id',
            'nombre',
            'es_bebida',
            'orden_display',
            'activo'
        ]

    def validate_nombre(self, valor):

        valor = valor.strip()

        if not valor:

            raise serializers.ValidationError(
                'Ingrese el nombre de la categoria.'
            )

        categorias = Categoria.objects.filter(
            nombre__iexact=valor
        )

        if self.instance:

            categorias = categorias.exclude(
                pk=self.instance.pk
            )

        if categorias.exists():

            raise serializers.ValidationError(
                'Ya existe una categoria con ese nombre.'
            )

        return valor

    @transaction.atomic
    def update(self, instance, validated_data):

        categoria = super().update(
            instance,
            validated_data
        )

        # Desactivar platos de una categoria inactiva

        if not categoria.activo:

            Plato.objects.filter(
                categoria_id=categoria.id
            ).update(
                disponible=False
            )

        return categoria



# SERIALIZADOR DE PLATOS


class PlatoAdminSerializer(serializers.ModelSerializer):

    categoria_nombre = serializers.CharField(
        source='categoria.nombre',
        read_only=True
    )

    tiene_receta = serializers.SerializerMethodField()

    precio = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal('0.01')
    )

    tiempo_preparacion_min = serializers.IntegerField(
        min_value=1,
        max_value=1440
    )

    disponible = serializers.BooleanField(
        required=False,
        default=False
    )

    imagen = serializers.ImageField(
        required=False,
        allow_null=True,
        max_length=255
    )

    imagen_url = serializers.URLField(
    max_length=2048,
    required=False,
    allow_blank=True,
    allow_null=True
    )

    class Meta:

        model = Plato

        fields = [
            'id',
            'nombre',
            'descripcion',
            'precio',
            'categoria',
            'categoria_nombre',
            'tiempo_preparacion_min',
            'disponible',
            'imagen',
            'imagen_url',
            'tiene_receta'
        ]

    def get_tiene_receta(self, obj):

        return RecetaInsumo.objects.filter(
            plato_id=obj.id
        ).exists()

    def validate_nombre(self, valor):

        valor = valor.strip()

        if not valor:

            raise serializers.ValidationError(
                'Ingrese el nombre del plato.'
            )

        return valor

    def validate_imagen(self, archivo):

        if archivo is None:
            return archivo

        # Limitar a 5 MB

        if archivo.size > 5 * 1024 * 1024:

            raise serializers.ValidationError(
                'La imagen no puede superar 5 MB.'
            )

        formatos = [
            'JPEG',
            'PNG',
            'WEBP'
        ]

        formato = getattr(
            archivo.image,
            'format',
            None
        )

        if formato not in formatos:

            raise serializers.ValidationError(
                'Utilice una imagen JPG, PNG o WEBP.'
            )

        return archivo


    def validate_imagen_url(self, valor):

        if not valor:
            return valor

        if not valor.lower().startswith(
            ('https://', 'http://')
        ):
            raise serializers.ValidationError(
                'Ingrese una URL HTTP o HTTPS valida.'
            )

        return valor

    def validate(self, attrs):

        categoria = attrs.get(
            'categoria',
            self.instance.categoria
            if self.instance else None
        )

        disponible = attrs.get(
            'disponible',
            self.instance.disponible
            if self.instance else False
        )

        # No habilitar platos de categorias inactivas

        if disponible and categoria and not categoria.activo:

            raise serializers.ValidationError({

                'disponible':
                    'La categoria se encuentra inactiva.'

            })

        # Para vender un plato debe tener una receta

        if disponible:

            if not self.instance:

                raise serializers.ValidationError({

                    'disponible': (
                        'Registre primero el plato como '
                        'no disponible y configure su receta.'
                    )

                })

            recetas = list(
                RecetaInsumo.objects.filter(
                    plato_id=self.instance.id
                ).select_related('insumo')
            )

            if not recetas:

                raise serializers.ValidationError({

                    'disponible':
                        'El plato no tiene receta configurada.'

                })

            # Verificar stock minimo para una porcion

            for receta in recetas:

                if (
                    receta.insumo.stock_actual <
                    receta.cantidad_por_porcion
                ):

                    raise serializers.ValidationError({

                        'disponible': (
                            'Stock insuficiente de '
                            + receta.insumo.nombre
                        )

                    })

        return attrs
