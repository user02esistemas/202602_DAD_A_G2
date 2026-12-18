
from rest_framework import serializers
from core.models import Mesa, Plato, Insumo
from core.models import Comanda
from core.models import Mesa, Plato, Insumo, LineaComanda
from decimal import Decimal
from rest_framework import serializers


class MesaEstadoSerializer(serializers.ModelSerializer):

    zona_nombre = serializers.CharField(
        source='zona.nombre',
        read_only=True
    )

    class Meta:
        model = Mesa
        fields = [
            'id',
            'numero',
            'capacidad',
            'zona',
            'zona_nombre',
            'estado'
        ]


class PlatoMenuSerializer(serializers.ModelSerializer):

    categoria_nombre = serializers.CharField(
        source='categoria.nombre',
        read_only=True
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
            'disponible'
        ]


class InsumoSerializer(serializers.ModelSerializer):

    unidad_nombre = serializers.CharField(
        source='unidad.nombre',
        read_only=True
    )

    unidad_abreviatura = serializers.CharField(
        source='unidad.abreviatura',
        read_only=True
    )

    stock_bajo = serializers.SerializerMethodField()

    def get_stock_bajo(self, obj):
        return obj.stock_actual <= obj.stock_minimo

    class Meta:
        model = Insumo
        fields = [
            'id',
            'nombre',
            'unidad',
            'unidad_nombre',
            'unidad_abreviatura',
            'stock_actual',
            'stock_minimo',
            'costo_unitario',
            'stock_bajo'
        ]

class AbrirComandaSerializer(serializers.Serializer):

    mesa_id = serializers.IntegerField(min_value=1)


class ComandaSerializer(serializers.ModelSerializer):

    mesa_numero = serializers.IntegerField(
        source='mesa.numero',
        read_only=True
    )

    mozo_usuario = serializers.CharField(
        source='mozo.usuario.username',
        read_only=True
    )

    class Meta:
        model = Comanda

        fields = [
            'id',
            'mesa',
            'mesa_numero',
            'mozo',
            'mozo_usuario',
            'estado',
            'fecha_apertura',
            'total'
        ]


class AgregarPlatoSerializer(serializers.Serializer):

    plato_id = serializers.IntegerField(min_value=1)

    cantidad = serializers.IntegerField(min_value=1)

    observacion = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True
    )


class LineaComandaSerializer(serializers.ModelSerializer):

    plato_nombre = serializers.CharField(
        source='plato.nombre',
        read_only=True
    )

    class Meta:
        model = LineaComanda

        fields = [
            'id',
            'comanda',
            'plato',
            'plato_nombre',
            'cantidad',
            'subtotal',
            'observacion',
            'estado'
        ]

class AbrirCajaSerializer(serializers.Serializer):

    turno = serializers.CharField(
        max_length=20,
        trim_whitespace=True
    )

    saldo_inicial = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal('0.00')
    )

    def validate_turno(self, value):

        if not value.strip():
            raise serializers.ValidationError(
                'El turno es obligatorio.'
            )

        return value.strip()