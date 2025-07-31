from django.urls import path
from .views import atms_api

urlpatterns = [
    path('atms/', atms_api, name='atms_api'),
] 