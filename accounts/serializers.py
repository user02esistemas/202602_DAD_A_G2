
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework.exceptions import AuthenticationFailed

from core.models import PerfilUsuario


class LoginSerializer(TokenObtainPairSerializer):

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        token['username'] = user.username
        token['nombre'] = user.get_full_name()

        try:
            token['rol'] = user.perfil.rol
        except PerfilUsuario.DoesNotExist:
            token['rol'] = None

        return token

    def validate(self, attrs):
        data = super().validate(attrs)

        try:
            perfil = self.user.perfil
        except PerfilUsuario.DoesNotExist:
            raise AuthenticationFailed(
                'El usuario no tiene un perfil asignado.'
            )

        if not perfil.activo:
            raise AuthenticationFailed(
                'El perfil del usuario se encuentra desactivado.'
            )

        data['usuario'] = {
            'id': self.user.id,
            'username': self.user.username,
            'nombre': self.user.get_full_name(),
            'rol': perfil.rol,
        }

        return data
