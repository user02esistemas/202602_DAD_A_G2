
from django.contrib import admin
from django.urls import path, include

from django.conf import settings
from django.conf.urls.static import static

from core.web_views import login_web, panel_web
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView
)


urlpatterns = [

    # ADMINISTRACION DJANGO
    path('admin/', admin.site.urls),

    # AUTENTICACION JWT
    path('api/auth/', include('accounts.urls')),

    # API DEL RESTAURANTE
    path('api/', include('core.urls')),

    # INTERFACES WEB
    path('web/', login_web, name='login_web'),

    path('web/panel/', panel_web, name='panel_web'),

]


# ARCHIVOS MULTIMEDIA - FOTOGRAFIAS

if settings.DEBUG:

    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )



# DOCUMENTACION DE LA API REST


urlpatterns += [

    path(
        'api/schema/',
        SpectacularAPIView.as_view(
            urlconf='config.urls'
        ),
        name='schema'
    ),

    path(
        'api/docs/',
        SpectacularSwaggerView.as_view(
            url_name='schema'
        ),
        name='swagger-ui'
    ),

    path(
        'api/redoc/',
        SpectacularRedocView.as_view(
            url_name='schema'
        ),
        name='redoc'
    ),

]