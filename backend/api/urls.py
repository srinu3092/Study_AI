from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import RegisterView, LoginView, UserProfileView, LectureCompletionView, LectureScheduleView, ResourceViewSet

router = DefaultRouter()
router.register(r'resources', ResourceViewSet, basename='resource')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/profile/', UserProfileView.as_view(), name='profile'),
    path('lectures/', LectureCompletionView.as_view(), name='lectures'),
    path('schedules/', LectureScheduleView.as_view(), name='schedules'),
    path('', include(router.urls)),
]
