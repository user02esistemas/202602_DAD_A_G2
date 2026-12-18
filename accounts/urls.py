
from django.urls import path

from .views import (
    LoginView,
    RefreshTokenView,
    PerfilActualView
)

urlpatterns = [

    path(
        'login/',
        LoginView.as_view(),
        name='login'
    ),

    path(
        'refresh/',
        RefreshTokenView.as_view(),
        name='refresh'
    ),

    path(
        'me/',
        PerfilActualView.as_view(),
        name='perfil_actual'
    ),

]
