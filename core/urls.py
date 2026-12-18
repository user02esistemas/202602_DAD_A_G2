
from django.urls import path

from core.views import (
    EstadoMesasView,
    MenuView,
    InventarioView,
    AbrirComandaView,
    AgregarPlatoComandaView,
    EnviarLineaCocinaView,
    CocinaPendientesView,
    ActualizarEstadoLineaView,
    AbrirCajaView,
    ComandasPorCobrarView,
    CobrarComandaView,
    CerrarCajaView,
    ReporteVentasTurnoView,
    ReporteTiemposPreparacionView,
    RankingPlatosVendidosView,
    ComparativaTurnosView,
    MiPerfilView,
    ComandaActivaMesaView,
    CatalogoPedidosView,
    TableroCocinaView,
    GestionLineaComandaView,
    TableroCajaView,
    ResumenTurnoCajaView,
    CategoriasAdminView,
    CategoriaDetalleAdminView,
    PlatosAdminView,
    PlatoDetalleAdminView,
    UnidadesAdminView,
    UnidadDetalleAdminView,
    InsumosAdminView,
    InsumoDetalleAdminView,
    AjustarStockInsumoView,
    RecetaAdminView,
    DashboardAdminView,
    HistorialTurnosAdminView,
    UsuariosAdminView,
    UsuarioDetalleAdminView,
    ZonasAdminView,
    ZonaDetalleAdminView,
    MesasAdminView,
    MesaDetalleAdminView,
)


urlpatterns = [

    path(
        'mesas/estado-actual/',
        EstadoMesasView.as_view(),
        name='mesas-estado-actual'
    ),

    path(
        'menu/',
        MenuView.as_view(),
        name='menu'
    ),

    path(
        'insumos/',
        InventarioView.as_view(),
        name='insumos'
    ),

    path(
        'comandas/',
        AbrirComandaView.as_view(),
        name='abrir-comanda'
    ),

    path(
        'comandas/<int:comanda_id>/platos/',
        AgregarPlatoComandaView.as_view(),
        name='agregar-plato-comanda'
    ),

    path(
        'lineas/<int:linea_id>/enviar-cocina/',
        EnviarLineaCocinaView.as_view(),
        name='enviar-linea-cocina'
    ),

    path(
        'cocina/pendientes/',
        CocinaPendientesView.as_view(),
        name='cocina-pendientes'
    ),

    path(
        'lineas/<int:linea_id>/estado/',
        ActualizarEstadoLineaView.as_view(),
        name='actualizar-estado-linea'
    ),

    path(
        'caja/abrir/',
        AbrirCajaView.as_view(),
        name='abrir-caja'
    ),

    path(
        'comandas/por-cobrar/',
        ComandasPorCobrarView.as_view(),
        name='comandas-por-cobrar'
    ),

    path(
        'comandas/<int:comanda_id>/pagar/',
        CobrarComandaView.as_view(),
        name='cobrar-comanda'
    ),

    path(
        'caja/cerrar/',
        CerrarCajaView.as_view(),
        name='cerrar-caja'
    ),

    path(
        'reportes/ventas-turno/',
        ReporteVentasTurnoView.as_view(),
        name='reporte-ventas-turno'
    ),

    path(
        'reportes/tiempos-preparacion/',
        ReporteTiemposPreparacionView.as_view(),
        name='reporte-tiempos-preparacion'
    ),

    path(
        'reportes/ranking-platos/',
        RankingPlatosVendidosView.as_view(),
        name='ranking-platos'
    ),

    path(
        'reportes/comparativa-turnos/',
        ComparativaTurnosView.as_view(),
        name='comparativa-turnos'
    ),

    path(
    'mi-perfil/',
    MiPerfilView.as_view(),
    name='mi-perfil'
    ),

    path(
    'mesas/<int:mesa_id>/comanda-activa/',
    ComandaActivaMesaView.as_view(),
    name='comanda-activa-mesa'
    ),

    path(
    'catalogo-pedidos/',
    CatalogoPedidosView.as_view(),
    name='catalogo-pedidos'
    ),

    path(
    'cocina/tablero/',
    TableroCocinaView.as_view(),
    name='tablero-cocina'
    ),

    path(
    'comandas/<int:comanda_id>/lineas/<int:linea_id>/',
    GestionLineaComandaView.as_view(),
    name='gestion-linea-comanda'
    ),

    path(
    'caja/tablero/',
    TableroCajaView.as_view(),
    name='tablero-caja'
    ),

    path(
    'caja/resumen-turno/',
    ResumenTurnoCajaView.as_view(),
    name='resumen-turno-caja'
    ),


    # ADMINISTRACION DE CATEGORIAS

    path(
        'admin/categorias/',
        CategoriasAdminView.as_view(),
        name='admin-categorias'
    ),

    path(
        'admin/categorias/<int:pk>/',
        CategoriaDetalleAdminView.as_view(),
        name='admin-categoria-detalle'
    ),

    # ADMINISTRACION DE PLATOS

    path(
        'admin/platos/',
        PlatosAdminView.as_view(),
        name='admin-platos'
    ),

    path(
        'admin/platos/<int:pk>/',
        PlatoDetalleAdminView.as_view(),
        name='admin-plato-detalle'
    ),


    # ADMINISTRACION DE INVENTARIO

    path(
        'admin/unidades/',
        UnidadesAdminView.as_view(),
        name='admin-unidades'
    ),

    path(
        'admin/unidades/<int:pk>/',
        UnidadDetalleAdminView.as_view(),
        name='admin-unidad-detalle'
    ),

    path(
        'admin/insumos/',
        InsumosAdminView.as_view(),
        name='admin-insumos'
    ),

    path(
        'admin/insumos/<int:pk>/',
        InsumoDetalleAdminView.as_view(),
        name='admin-insumo-detalle'
    ),

    path(
        'admin/insumos/<int:pk>/ajustar-stock/',
        AjustarStockInsumoView.as_view(),
        name='admin-ajustar-stock'
    ),

    path(
    'admin/platos/<int:plato_id>/receta/',
    RecetaAdminView.as_view(),
    name='admin-receta-plato'
    ),

    path(
    'admin/dashboard/',
    DashboardAdminView.as_view(),
    name='admin-dashboard'
    ),

    path(
    'admin/historial-turnos/',
    HistorialTurnosAdminView.as_view(),
    name='admin-historial-turnos'
    ),

        # ADMINISTRACION DE USUARIOS

    path(
        'admin/usuarios/',
        UsuariosAdminView.as_view(),
        name='admin-usuarios'
    ),

    path(
        'admin/usuarios/<int:pk>/',
        UsuarioDetalleAdminView.as_view(),
        name='admin-usuario-detalle'
    ),

        # ADMINISTRACION DE MESAS Y ZONAS

    path(
        'admin/zonas/',
        ZonasAdminView.as_view(),
        name='admin-zonas'
    ),

    path(
        'admin/zonas/<int:pk>/',
        ZonaDetalleAdminView.as_view(),
        name='admin-zona-detalle'
    ),

    path(
        'admin/mesas/',
        MesasAdminView.as_view(),
        name='admin-mesas'
    ),

    path(
        'admin/mesas/<int:pk>/',
        MesaDetalleAdminView.as_view(),
        name='admin-mesa-detalle'
    ),

]
