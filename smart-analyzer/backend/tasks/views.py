from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from .models import Task
from .serializers import (
    TaskSerializer, TaskListSerializer, SuggestionSerializer,
    RegisterSerializer, LoginSerializer, UserSerializer, LegacyTaskSerializer
)
from .scoring import score_and_sort_tasks, get_top_suggestions, detect_cycles

# Authentication Views
class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            refresh = RefreshToken.for_user(user)
            return Response({
                'user': UserSerializer(user).data,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            user = authenticate(
                username=serializer.validated_data['username'],
                password=serializer.validated_data['password']
            )
            if user:
                refresh = RefreshToken.for_user(user)
                return Response({
                    'user': UserSerializer(user).data,
                    'tokens': {
                        'refresh': str(refresh),
                        'access': str(refresh.access_token),
                    }
                })
            return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

# Task CRUD Views
class TaskListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tasks = Task.objects.filter(user=request.user)
        serializer = TaskSerializer(tasks, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = TaskSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            task = serializer.save()
            return Response(TaskSerializer(task).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class TaskDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return Task.objects.get(pk=pk, user=user)
        except Task.DoesNotExist:
            return None

    def get(self, request, pk):
        task = self.get_object(pk, request.user)
        if not task:
            return Response({'error': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = TaskSerializer(task)
        return Response(serializer.data)

    def put(self, request, pk):
        task = self.get_object(pk, request.user)
        if not task:
            return Response({'error': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = TaskSerializer(task, data=request.data, context={'request': request})
        if serializer.is_valid():
            task = serializer.save()
            return Response(TaskSerializer(task).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        task = self.get_object(pk, request.user)
        if not task:
            return Response({'error': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)
        task.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

# Analysis Views
class AnalyzeTasksView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # Support both legacy format and new format
        if 'tasks' in request.data:
            # Legacy format - analyze provided tasks
            serializer = TaskListSerializer(data=request.data)
            if not serializer.is_valid():
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

            tasks_data = serializer.validated_data['tasks']
            tasks = [LegacyTaskSerializer(data=task_data).create(task_data) for task_data in tasks_data]
        else:
            # New format - analyze user's tasks from database
            tasks_queryset = Task.objects.filter(user=request.user)
            tasks = []
            for task in tasks_queryset:
                # Convert to legacy format for scoring
                legacy_task = LegacyTaskSerializer().create({
                    'id': str(task.id),
                    'title': task.title,
                    'due_date': task.due_date.isoformat(),
                    'estimated_hours': task.estimated_hours,
                    'importance': task.importance,
                    'dependencies': [str(dep.id) for dep in task.dependencies.all()]
                })
                tasks.append(legacy_task)

        # Check for cycles
        cycles = detect_cycles(tasks)
        if cycles:
            return Response({
                'error': 'Circular dependencies detected',
                'cycles': cycles
            }, status=status.HTTP_400_BAD_REQUEST)

        # Get strategy from query param, default smart_balance
        strategy = request.query_params.get('strategy', 'smart_balance')

        scored_tasks = score_and_sort_tasks(tasks, strategy)

        # Update scores in database if analyzing user's tasks
        if 'tasks' not in request.data:
            for legacy_task in scored_tasks:
                try:
                    task = Task.objects.get(id=int(legacy_task.id), user=request.user)
                    task.score = legacy_task.score
                    task.explanation = legacy_task.explanation
                    task.save()
                except (Task.DoesNotExist, ValueError):
                    pass

        result_serializer = LegacyTaskSerializer(scored_tasks, many=True)
        return Response({'tasks': result_serializer.data})

class SuggestTasksView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Get user's tasks from database
        tasks_queryset = Task.objects.filter(user=request.user)
        tasks = []
        for task in tasks_queryset:
            # Convert to legacy format for scoring
            legacy_task = LegacyTaskSerializer().create({
                'id': str(task.id),
                'title': task.title,
                'due_date': task.due_date.isoformat(),
                'estimated_hours': task.estimated_hours,
                'importance': task.importance,
                'dependencies': [str(dep.id) for dep in task.dependencies.all()]
            })
            tasks.append(legacy_task)

        strategy = request.query_params.get('strategy', 'smart_balance')
        suggestions = get_top_suggestions(tasks, strategy, 3)

        serializer = SuggestionSerializer(suggestions, many=True)
        return Response({'suggestions': serializer.data})