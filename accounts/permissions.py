
from rest_framework.permissions import BasePermission
from core.models import PerfilUsuario


class RolePermission(BasePermission):
    """
    Clase base para controlar el acceso mediante roles.
    """

    allowed_roles = ()

    message = "No tienes permisos para realizar esta operacion."

    def has_permission(self, request, view):

        user = request.user

        # Verificar autenticacion
        if not user or not user.is_authenticated:
            return False

        # Obtener perfil del usuario
        try:
            perfil = user.perfil
        except PerfilUsuario.DoesNotExist:
            return False

        # Verificar que el perfil este activo
        if not perfil.activo:
            return False

        # Verificar rol autorizado
        return perfil.rol in self.allowed_roles


class IsAdmin(RolePermission):
    allowed_roles = ('ADMIN',)


class IsMozo(RolePermission):
    allowed_roles = ('MOZO',)


class IsCocinero(RolePermission):
    allowed_roles = ('COCINERO',)


class IsCajero(RolePermission):
    allowed_roles = ('CAJERO',)


class IsAdminOrCajero(RolePermission):
    allowed_roles = ('ADMIN', 'CAJERO')


class IsAdminOrMozo(RolePermission):
    allowed_roles = ('ADMIN', 'MOZO')
