from rest_framework import serializers
from django.contrib.auth.models import User
from .models import LectureCompletion, LectureSchedule, Resource

class UserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='first_name')

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'name')

class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def create(self, validated_data):
        email = validated_data['email'].lower()
        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data['password'],
            first_name=validated_data['name']
        )
        return user

class LectureCompletionSerializer(serializers.ModelSerializer):
    class Meta:
        model = LectureCompletion
        fields = ('id', 'lecture_number', 'completed_at')
        read_only_fields = ('id', 'completed_at')

class LectureScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = LectureSchedule
        fields = ('id', 'lecture_number', 'scheduled_for')
        read_only_fields = ('id',)

class ResourceSerializer(serializers.ModelSerializer):
    url = serializers.URLField(required=False, allow_null=True, allow_blank=True)
    file = serializers.FileField(required=False, allow_null=True)

    class Meta:
        model = Resource
        fields = ('id', 'url', 'file', 'label', 'lec_no', 'status', 'title', 'summary', 'tags', 'notes', 'scheduled_for', 'created_at')
        read_only_fields = ('id', 'status', 'title', 'summary', 'tags', 'notes', 'created_at')
