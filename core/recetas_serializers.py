
from decimal import Decimal

from rest_framework import serializers


# INGREDIENTE DE UNA RECETA


class IngredienteRecetaSerializer(serializers.Serializer):

    insumo_id = serializers.IntegerField(
        min_value=1
    )

    cantidad_por_porcion = serializers.DecimalField(
        max_digits=10,
        decimal_places=3,
        min_value=Decimal('0.001')
    )


# GUARDAR RECETA COMPLETA


class GuardarRecetaSerializer(serializers.Serializer):

    ingredientes = IngredienteRecetaSerializer(
        many=True,
        allow_empty=True
    )

    def validate_ingredientes(self, ingredientes):

        ids = [
            item['insumo_id']
            for item in ingredientes
        ]

        if len(ids) != len(set(ids)):

            raise serializers.ValidationError(
                'No se puede repetir un insumo en la receta.'
            )

        return ingredientes
