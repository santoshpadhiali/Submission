from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Task

class TaskSerializer(serializers.ModelSerializer):
    dependencies = serializers.ListField(
        child=serializers.CharField(),
        write_only=True,
        required=False
    )
    dependencies_display = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Task
        fields = [
            'id', 'title', 'description', 'category', 'due_date', 'estimated_hours',
            'importance', 'status', 'dependencies', 'dependencies_display', 'tags',
            'score', 'explanation', 'created_at', 'updated_at', 'completed_at'
        ]
        read_only_fields = ['id', 'score', 'explanation', 'created_at', 'updated_at', 'completed_at']

    def get_dependencies_display(self, obj):
        return [task.title for task in obj.dependencies.all()]

    def create(self, validated_data):
        dependencies_data = validated_data.pop('dependencies', [])
        user = self.context['request'].user
        task = Task.objects.create(user=user, **validated_data)

        # Handle dependencies
        if dependencies_data:
            dependencies = Task.objects.filter(
                user=user,
                id__in=dependencies_data
            )
            task.dependencies.set(dependencies)

        return task

    def update(self, instance, validated_data):
        dependencies_data = validated_data.pop('dependencies', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if dependencies_data is not None:
            dependencies = Task.objects.filter(
                user=instance.user,
                id__in=dependencies_data
            )
            instance.dependencies.set(dependencies)

        instance.save()
        return instance

class TaskListSerializer(serializers.Serializer):
    tasks = serializers.ListField(child=TaskSerializer())

class SuggestionSerializer(serializers.Serializer):
    id = serializers.CharField()
    title = serializers.CharField()
    score = serializers.FloatField()
    explanation = serializers.CharField()

# Legacy serializer for backward compatibility
class LegacyTaskSerializer(serializers.Serializer):
    id = serializers.CharField()
    title = serializers.CharField()
    due_date = serializers.CharField()
    estimated_hours = serializers.FloatField()
    importance = serializers.IntegerField(min_value=1, max_value=10)
    dependencies = serializers.ListField(child=serializers.CharField())
    score = serializers.FloatField(read_only=True)
    explanation = serializers.CharField(read_only=True)

    def create(self, validated_data):
        from .models import LegacyTask
        return LegacyTask(**validated_data)

    def update(self, instance, validated_data):
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        return instance

# Authentication serializers
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name']

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password_confirm', 'first_name', 'last_name']

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError("Passwords don't match")
        return data

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        user = User.objects.create_user(**validated_data)
        return user

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField()