from django.db import models
from django.contrib.auth.models import User

class LectureCompletion(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='completions')
    lecture_number = models.IntegerField()
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'lecture_number')
        ordering = ['lecture_number']

    def __str__(self):
        return f"{self.user.username} - Lecture {self.lecture_number}"

class LectureSchedule(models.Model):
    SCHEDULE_CHOICES = (
        ('today', 'Today'),
        ('tomorrow', 'Tomorrow'),
        ('remaining', 'Remaining'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='schedules')
    lecture_number = models.IntegerField()
    scheduled_for = models.CharField(max_length=20, choices=SCHEDULE_CHOICES, default='remaining')

    class Meta:
        unique_together = ('user', 'lecture_number')
        ordering = ['lecture_number']

    def __str__(self):
        return f"{self.user.username} - Lecture {self.lecture_number} ({self.scheduled_for})"

class Resource(models.Model):
    STATUS_CHOICES = (
        ('analyzing', 'Analyzing'),
        ('done', 'Done'),
        ('error', 'Error'),
    )
    
    SCHEDULE_CHOICES = (
        ('today', 'Today'),
        ('tomorrow', 'Tomorrow'),
        ('remaining', 'Remaining'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='resources')
    url = models.URLField(max_length=2000, null=True, blank=True)
    file = models.FileField(upload_to='resources/', null=True, blank=True)
    label = models.CharField(max_length=500)
    lec_no = models.IntegerField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='analyzing')
    scheduled_for = models.CharField(max_length=20, choices=SCHEDULE_CHOICES, default='remaining')
    
    # AI generated fields
    title = models.CharField(max_length=500, blank=True, default='')
    summary = models.TextField(blank=True, default='')
    tags = models.JSONField(default=list, blank=True)
    notes = models.JSONField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.title or self.label}"
