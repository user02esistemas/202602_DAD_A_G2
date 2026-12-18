
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated

from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.views import TokenRefreshView

from .serializers import LoginSerializer


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


class RefreshTokenView(TokenRefreshView):
    permission_classes = [AllowAny]
    authentication_classes = []


class PerfilActualView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        usuario = request.user
        perfil = usuario.perfil

        return Response({
            'id': usuario.id,
            'username': usuario.username,
            'nombre': usuario.get_full_name(),
            'rol': perfil.rol,
            'activo': perfil.activo,
        })
