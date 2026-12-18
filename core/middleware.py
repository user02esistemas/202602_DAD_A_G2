
import re

from core.eventos import notificar_cambio



# DETECTAR OPERACIONES DEL RESTAURANTE


class EventosRestauranteMiddleware:

    def __init__(self, get_response):

        self.get_response = get_response

    def __call__(self, request):

        respuesta = self.get_response(request)

        # IGNORAR CONSULTAS Y OPERACIONES FALLIDAS

        if request.method not in [
            'POST',
            'PUT',
            'PATCH',
            'DELETE'
        ]:

            return respuesta

        if not 200 <= respuesta.status_code < 300:

            return respuesta

        modulo = self.identificar_modulo(
            request.path_info
        )

        if modulo:

            notificar_cambio(modulo)

        return respuesta

    # ======================================
    # IDENTIFICAR OPERACION REALIZADA
    # ======================================

    def identificar_modulo(self, ruta):

        # COBRO DE COMANDA

        if re.fullmatch(
            r'/api/comandas/\d+/pagar/',
            ruta
        ):

            return 'cobro'

        # OPERACIONES DE COCINA

        if ruta.startswith('/api/lineas/'):

            return 'cocina'

        # APERTURA Y GESTION DE COMANDAS

        if ruta.startswith('/api/comandas/'):

            return 'comandas'

        # APERTURA Y CIERRE DE CAJA

        if ruta.startswith('/api/caja/'):

            return 'caja'

        # GESTION DE INVENTARIO

        if ruta.startswith((
            '/api/admin/insumos/',
            '/api/admin/unidades/'
        )):

            return 'inventario'

        # GESTION DEL MENU Y RECETAS

        if ruta.startswith((
            '/api/admin/platos/',
            '/api/admin/categorias/'
        )):

            return 'menu'

        # GESTION DE MESAS Y ZONAS

        if ruta.startswith((
            '/api/admin/mesas/',
            '/api/admin/zonas/'
        )):

            return 'mesas'

        # GESTION DE USUARIOS

        if ruta.startswith('/api/admin/usuarios/'):

            return 'usuarios'

        return None


        
