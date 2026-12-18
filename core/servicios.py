
from django.core.exceptions import ImproperlyConfigured


# ==========================================
# SERVICIOS DEL RESTAURANTE
# ==========================================

SERVICIOS = (
    'salon',
    'cocina',
    'caja'
)


# ==========================================
# CLASIFICAR LAS RUTAS REST
# ==========================================

def identificar_servicio(ruta):

    # ======================================
    # SERVICIO 2: COCINA KDS
    # ======================================

    if ruta.startswith('cocina/'):
        return 'cocina'

    if (
        ruta.startswith('lineas/')
        and ruta.endswith('/estado/')
    ):
        return 'cocina'

    if ruta == 'reportes/tiempos-preparacion/':
        return 'cocina'


    # ======================================
    # SERVICIO 3: CAJA E INVENTARIO
    # ======================================

    if ruta.startswith('caja/'):
        return 'caja'

    if ruta == 'comandas/por-cobrar/':
        return 'caja'

    if (
        ruta.startswith('comandas/')
        and ruta.endswith('/pagar/')
    ):
        return 'caja'

    if ruta.startswith('insumos/'):
        return 'caja'

    if ruta.startswith((
        'admin/insumos/',
        'admin/unidades/',
        'admin/dashboard/',
        'admin/historial-turnos/'
    )):
        return 'caja'

    if ruta in (
        'reportes/ventas-turno/',
        'reportes/ranking-platos/',
        'reportes/comparativa-turnos/'
    ):
        return 'caja'


    # ======================================
    # SERVICIO 1: SALON Y PEDIDOS
    # ======================================

    if ruta.startswith((
        'mesas/',
        'comandas/',
        'menu/',
        'catalogo-pedidos/',
        'mi-perfil/',
        'admin/mesas/',
        'admin/zonas/',
        'admin/platos/',
        'admin/categorias/',
        'admin/usuarios/'
    )):
        return 'salon'

    if (
        ruta.startswith('lineas/')
        and ruta.endswith('/enviar-cocina/')
    ):
        return 'salon'


    # NO EXPONER RUTAS SIN CLASIFICAR

    raise ImproperlyConfigured(
        f'Ruta sin servicio asignado: {ruta}'
    )


# ==========================================
# AGRUPAR RUTAS POR SERVICIO
# ==========================================

def agrupar_rutas():

    from core.urls import urlpatterns

    grupos = {
        servicio: []
        for servicio in SERVICIOS
    }

    for patron in urlpatterns:

        ruta = str(patron.pattern)

        servicio = identificar_servicio(ruta)

        grupos[servicio].append(patron)

    return grupos


