from django.shortcuts import render


def login_web(request):
    return render(request, 'core/login.html')

def panel_web(request):
    return render(request, 'core/panel.html')