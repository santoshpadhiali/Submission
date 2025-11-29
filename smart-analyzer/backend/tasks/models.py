from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from datetime import datetime
from typing import List, Optional

class Task(models.Model):
    STATUS_CHOICES = [
        ('todo', 'To Do'),
        ('in-progress', 'In Progress'),
        ('completed', 'Completed'),
    ]

    CATEGORY_CHOICES = [
        ('work', 'Work'),
        ('personal', 'Personal'),
        ('urgent', 'Urgent'),
        ('project', 'Project'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tasks')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='work')
    due_date = models.DateField()
    estimated_hours = models.FloatField(default=1.0)
    importance = models.IntegerField(default=5, choices=[(i, i) for i in range(1, 11)])
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='todo')
    dependencies = models.ManyToManyField('self', blank=True, symmetrical=False)
    tags = models.JSONField(default=list, blank=True)  # Store as JSON array
    score = models.FloatField(default=0.0)
    explanation = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-score', 'due_date']

    def __str__(self):
        return self.title

    @property
    def due_datetime(self) -> Optional[datetime]:
        return self.due_date

    def is_past_due(self) -> bool:
        return self.due_date < timezone.now().date() and self.status != 'completed'

    def days_until_due(self) -> Optional[int]:
        if self.status == 'completed':
            return None
        delta = self.due_date - timezone.now().date()
        return delta.days

    def save(self, *args, **kwargs):
        if self.status == 'completed' and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status != 'completed':
            self.completed_at = None
        super().save(*args, **kwargs)

# Keep the old class for backward compatibility with scoring.py
class LegacyTask:
    def __init__(self, id: str, title: str, due_date: str, estimated_hours: float, importance: int, dependencies: List[str]):
        self.id = id
        self.title = title
        self.due_date = due_date
        self.estimated_hours = estimated_hours
        self.importance = importance
        self.dependencies = dependencies
        self.score = 0.0
        self.explanation = ""

    @property
    def due_datetime(self) -> Optional[datetime]:
        try:
            return datetime.fromisoformat(self.due_date)
        except ValueError:
            return None

    def is_past_due(self) -> bool:
        due = self.due_datetime
        if due:
            return due < datetime.now()
        return False

    def days_until_due(self) -> Optional[int]:
        due = self.due_datetime
        if due:
            delta = due - datetime.now()
            return delta.days
        return None