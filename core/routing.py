from django.urls import path
from core.consumers import RestauranteConsumer


websocket_urlpatterns = [

    path(
        'ws/restaurante/',
        RestauranteConsumer.as_asgi()
    )

]