
import os

from django.core.asgi import get_asgi_application


os.environ.setdefault(
    'DJANGO_SETTINGS_MODULE',
    'config.settings_servicio'
)


# INICIALIZAR DJANGO

django_asgi_app = get_asgi_application()


from django.conf import settings

from channels.routing import (
    ProtocolTypeRouter,
    URLRouter
)

from channels.security.websocket import (
    AllowedHostsOriginValidator
)



# PROTOCOLOS DEL SERVICIO


protocolos = {

    'http': django_asgi_app

}



# WEBSOCKET CENTRALIZADO EN COCINA


if settings.RESTAURANTE_SERVICIO == 'cocina':

    from core.routing import websocket_urlpatterns

    protocolos['websocket'] = AllowedHostsOriginValidator(

        URLRouter(
            websocket_urlpatterns
        )

    )



# APLICACION ASGI


application = ProtocolTypeRouter(
    protocolos
)


