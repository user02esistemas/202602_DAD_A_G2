
from rest_framework import serializers

from core.models import Mesa, Zona, Comanda


ESTADOS_COMANDA_ACTIVA = [
    'ABIERTA',
    'EN_PREPARACION',
    'LISTA'
]



# SERIALIZADOR DE ZONAS


class ZonaAdminSerializer(serializers.ModelSerializer):

    total_mesas = serializers.SerializerMethodField()

    class Meta:
        model = Zona

        fields = [
            'id',
            'nombre',
            'descripcion',
            'total_mesas'
        ]

    def get_total_mesas(self, obj):
        return obj.mesas.count()

    def validate_nombre(self, valor):

        valor = valor.strip()

        consulta = Zona.objects.filter(
            nombre__iexact=valor
        )

        if self.instance:
            consulta = consulta.exclude(
                pk=self.instance.pk
            )

        if consulta.exists():
            raise serializers.ValidationError(
                'Ya existe una zona con ese nombre.'
            )

        return valor



# SERIALIZADOR DE MESAS


class MesaAdminSerializer(serializers.ModelSerializer):

    numero = serializers.IntegerField(
        min_value=1,
        max_value=2147483647
    )

    capacidad = serializers.IntegerField(
        min_value=1,
        max_value=100
    )

    zona_nombre = serializers.CharField(
        source='zona.nombre',
        read_only=True
    )

    tiene_comanda_activa = serializers.SerializerMethodField()

    tiene_historial = serializers.SerializerMethodField()

    class Meta:
        model = Mesa

        fields = [
            'id',
            'numero',
            'capacidad',
            'zona',
            'zona_nombre',
            'estado',
            'tiene_comanda_activa',
            'tiene_historial'
        ]

    def get_tiene_comanda_activa(self, obj):

        return Comanda.objects.filter(
            mesa_id=obj.id,
            estado__in=ESTADOS_COMANDA_ACTIVA
        ).exists()

    def get_tiene_historial(self, obj):

        return Comanda.objects.filter(
            mesa_id=obj.id
        ).exists()

    def validate_numero(self, valor):

        consulta = Mesa.objects.filter(
            numero=valor
        )

        if self.instance:
            consulta = consulta.exclude(
                pk=self.instance.pk
            )

        if consulta.exists():

            raise serializers.ValidationError(
                'Ya existe una mesa con ese numero.'
            )

        return valor

    def validate(self, attrs):

        mesa = self.instance

        estado = attrs.get(
            'estado',
            mesa.estado if mesa else 'LIBRE'
        )

        # PROTEGER MESAS CON COMANDAS ACTIVAS

        if mesa:

            if (
                mesa.estado == 'OCUPADA'
                or self.get_tiene_comanda_activa(mesa)
            ):

                raise serializers.ValidationError(
                    'No se puede modificar una mesa ocupada '
                    'o con una comanda activa.'
                )

            # CONSERVAR NUMERO EN REPORTES HISTORICOS

            nuevo_numero = attrs.get(
                'numero',
                mesa.numero
            )

            if (
                nuevo_numero != mesa.numero
                and self.get_tiene_historial(mesa)
            ):

                raise serializers.ValidationError(
                    'No se puede cambiar el numero de una '
                    'mesa que tiene historial de comandas.'
                )

        # OCUPADA SE ASIGNA AL ABRIR COMANDA

        if estado == 'OCUPADA':

            raise serializers.ValidationError({
                'estado': (
                    'La mesa se ocupa automaticamente '
                    'al abrir una comanda.'
                )
            })

        return attrs
