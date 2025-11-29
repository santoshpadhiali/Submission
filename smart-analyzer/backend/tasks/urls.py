from django.urls import path
from . import views

urlpatterns = [
    # Authentication
    path('auth/register/', views.RegisterView.as_view(), name='register'),
    path('auth/login/', views.LoginView.as_view(), name='login'),
    path('auth/profile/', views.ProfileView.as_view(), name='profile'),

    # Task CRUD
    path('tasks/', views.TaskListView.as_view(), name='task_list'),
    path('tasks/<int:pk>/', views.TaskDetailView.as_view(), name='task_detail'),

    # Analysis (legacy and new)
    path('tasks/analyze/', views.AnalyzeTasksView.as_view(), name='analyze_tasks'),
    path('tasks/suggest/', views.SuggestTasksView.as_view(), name='suggest_tasks'),
]