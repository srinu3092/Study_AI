import json
import logging
import os
import re
from rest_framework import status, viewsets
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.authtoken.models import Token
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.conf import settings
from anthropic import Anthropic
from youtube_transcript_api import YouTubeTranscriptApi

from .models import LectureCompletion, LectureSchedule, Resource
from .serializers import RegisterSerializer, UserSerializer, ResourceSerializer, LectureScheduleSerializer

logger = logging.getLogger(__name__)

# Topics mapping for Claude prompting
TOPICS = {
    1:'Python Syntax Basics',2:'Control Flow',3:'Functions Basics',4:'Functions Advanced',
    5:'Modules & Packages',6:'Lists & Tuples',7:'Dictionaries & Sets',8:'Advanced Data Structures',
    9:'Strings & Text Processing',10:'OOP - Classes Basics',11:'OOP - Methods & Inheritance',
    12:'OOP - Special Methods',13:'OOP - Advanced Concepts',14:'File Handling Basics',
    15:'Error Handling',16:'Iterators & Generators',17:'Context Managers',18:'Closures & Decorators',
    19:'Concurrency Basics',20:'Type Hints',21:'Virtual Environments',22:'Unit Testing',
    23:'Logging & Debugging',24:'Regular Expressions',25:'Data Classes',26:'Abstract Classes',
    27:'Design Patterns',28:'Python Packaging',
    29:'JavaScript ES6+',30:'Vanilla JS SPA',31:'Forms & Data Persistence',32:'Advanced SPA & Deployment',
    33:'Django Project Setup',34:'Apps & URL Routing',35:'Function-Based Views',36:'Class-Based Views',
    37:'Django ORM Basics',38:'ORM Relationships',39:'Template Inheritance',40:'Forms Basics',
    41:'User Authentication Setup',42:'Custom User Model',43:'Permissions & Groups',
    44:'Django REST Framework Intro',45:'API Serializers',46:'Authentication in APIs',
    47:'Advanced API Features',48:'Form Validation',49:'Model Validation',50:'File Uploads & Media',
    51:'Testing Basics',52:'Model & View Testing',53:'API Testing',54:'Signals & Middleware',55:'Deployment & Best Practices'
}

COMMON_TERMS = {
    "class": "A blueprint or template for creating objects in Object-Oriented Programming.",
    "function": "A reusable block of code that performs a specific task when called.",
    "variable": "A named storage location in memory used to hold data that can change.",
    "django": "A high-level Python web framework that encourages rapid development and clean design.",
    "models": "Django classes that map to database tables, representing the data structure.",
    "orm": "Object-Relational Mapping, a technique that lets you query and manipulate data from a database using object-oriented code.",
    "loop": "A programming construct that repeats a block of code while a condition is met.",
    "unittest": "A built-in Python module used to write and run unit tests for code verification.",
    "api": "Application Programming Interface, a set of protocols for building and integrating application software.",
    "serializer": "A component that converts complex data (like querysets) to native Python datatypes that can be rendered to JSON.",
    "token": "A token authentication string used to authorize API calls."
}

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'user': {
                    'name': user.first_name,
                    'email': user.email
                }
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email')
        password = request.data.get('password')

        if not email or not password:
            return Response({'error': 'Please provide both email and password.'}, status=status.HTTP_400_BAD_REQUEST)

        # Authenticate using email as username (normalized to lowercase)
        user = authenticate(username=email.lower(), password=password)
        if user:
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'user': {
                    'name': user.first_name,
                    'email': user.email
                }
            })
        return Response({'error': 'Invalid credentials.'}, status=status.HTTP_400_BAD_REQUEST)

class UserProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            'name': user.first_name,
            'email': user.email
        })

class LectureCompletionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        completions = LectureCompletion.objects.filter(user=request.user)
        done_list = list(completions.values_list('lecture_number', flat=True))
        return Response({'done': done_list})

    def post(self, request):
        lecture_number = request.data.get('lecture_number')
        if lecture_number is None:
            return Response({'error': 'lecture_number is required.'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            lecture_number = int(lecture_number)
        except ValueError:
            return Response({'error': 'lecture_number must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)

        completion_qs = LectureCompletion.objects.filter(user=request.user, lecture_number=lecture_number)
        if completion_qs.exists():
            completion_qs.delete()
            completed = False
        else:
            LectureCompletion.objects.create(user=request.user, lecture_number=lecture_number)
            completed = True

        completions = LectureCompletion.objects.filter(user=request.user)
        done_list = list(completions.values_list('lecture_number', flat=True))
        
        return Response({
            'completed': completed,
            'done': done_list
        })

class LectureScheduleView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        schedules = LectureSchedule.objects.filter(user=request.user)
        serializer = LectureScheduleSerializer(schedules, many=True)
        return Response(serializer.data)

    def post(self, request):
        lec_no = request.data.get('lecture_number')
        sched = request.data.get('scheduled_for')
        
        if lec_no is None or sched is None:
            return Response({'error': 'lecture_number and scheduled_for are required.'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            lec_no = int(lec_no)
        except ValueError:
            return Response({'error': 'lecture_number must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)

        if sched not in ['today', 'tomorrow', 'remaining']:
            return Response({'error': 'scheduled_for must be "today", "tomorrow", or "remaining".'}, status=status.HTTP_400_BAD_REQUEST)

        schedule, created = LectureSchedule.objects.get_or_create(
            user=request.user,
            lecture_number=lec_no
        )
        schedule.scheduled_for = sched
        schedule.save()
        
        return Response(LectureScheduleSerializer(schedule).data)

def extract_youtube_video_id(url):
    if not url:
        return None
    pattern = r'(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})'
    match = re.search(pattern, url)
    return match.group(1) if match else None

def get_youtube_transcript(video_id):
    try:
        api = YouTubeTranscriptApi()
        transcript_list = api.fetch(video_id)
        text = " ".join([snippet.text for snippet in transcript_list])
        return text
    except Exception as e:
        logger.error(f"Failed to fetch YouTube transcript: {e}")
        return None

def generate_youtube_notes(url, video_id, transcript_text, lec_no):
    words = transcript_text.split()
    chunks = []
    chunk_size = 120
    for i in range(0, len(words), chunk_size):
        chunks.append(" ".join(words[i:i+chunk_size]))
    
    sections = []
    for idx, chunk in enumerate(chunks[:5]):
        sections.append({
            "heading": f"Video Section {idx+1}",
            "content": chunk,
            "keyPoints": [
                "Detailed concept mentioned in this video segment.",
                "Review this timestamp/topic in the original video."
            ]
        })
    
    key_terms = []
    text_lower = transcript_text.lower()
    for term, definition in COMMON_TERMS.items():
        if term in text_lower:
            key_terms.append({"term": term.capitalize(), "definition": definition})
            
    if not key_terms:
        key_terms = [{"term": "Video Tutorial", "definition": "Instructional content presented in this video guide."}]

    topic = TOPICS.get(lec_no, "Video Tutorial") if lec_no else "Video Guide"
    
    notes = {
        "title": f"Video Notes: {topic}",
        "summary": f"This study guide contains the actual transcribed speech from the YouTube video. It covers topics related to {topic}.",
        "tags": ["youtube", "video-notes", "transcript"],
        "sections": sections,
        "keyTerms": key_terms,
        "practiceIdeas": [
            "Follow along with the video examples and write the code yourself.",
            "Try to extend the video project with one custom feature."
        ],
        "relatedTopics": [
            f"Syllabus Topic: {topic}",
            "Video Learning"
        ]
    }
    return notes

def generate_mock_notes(url_or_filename, label, lec_no):
    topic = TOPICS.get(lec_no, "Core Concepts") if lec_no else (label or "Web Resource")
    
    notes = {
        "title": f"Complete Guide to {topic}",
        "summary": f"A comprehensive learning resource focusing on {topic}. This guide outlines fundamental concepts, best practices, and practical examples.",
        "tags": ["study-guide", "python" if (lec_no and lec_no <= 28) else "django"],
        "sections": [
            {
                "heading": f"Introduction to {topic}",
                "content": f"This section introduces the foundational principles of {topic}. Understanding these core concepts is essential for building efficient applications and writing clean, maintainable code.",
                "keyPoints": [
                    f"Core syntax and structures associated with {topic}.",
                    f"Common design patterns and operational workflows.",
                    "Key differences compared to alternative paradigms."
                ]
            },
            {
                "heading": "Practical Implementation & Examples",
                "content": "To solidify your understanding, this section reviews a standard implementation pattern. Pay close attention to how edge cases are handled and how inputs are validated.",
                "keyPoints": [
                    "Step-by-step code walkthrough.",
                    "Optimizing performance and reducing resource consumption.",
                    "Recommended practices for testing and debugging."
                ]
            }
        ],
        "keyTerms": [
            {"term": f"{topic} Syntax", "definition": "The formal rules governing valid statements in this context."},
            {"term": "Best Practice", "definition": "A methodology that has consistently shown results superior to those achieved with other means."}
        ],
        "practiceIdeas": [
            f"Write a simple program implementing the core workflows of {topic}.",
            f"Refactor an existing piece of code to leverage {topic} for improved efficiency.",
            "Write unit tests to verify your implementation against common edge cases."
        ],
        "relatedTopics": [
            "Advanced Python Programming",
            "Software Architecture & Design Patterns"
        ]
    }
    return notes

class ResourceViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = ResourceSerializer
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_queryset(self):
        return Resource.objects.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        url = request.data.get('url')
        label = request.data.get('label')
        lec_no = request.data.get('lec_no')
        file_obj = request.FILES.get('file')

        if not url and not file_obj:
            return Response({'error': 'Either URL or File must be provided.'}, status=status.HTTP_400_BAD_REQUEST)

        # Set default label from filename if file is uploaded
        if file_obj and not label:
            filename = file_obj.name
            label = os.path.splitext(filename)[0].replace('_', ' ').replace('-', ' ').title()

        resource = Resource.objects.create(
            user=request.user,
            url=url,
            file=file_obj,
            label=label or url or "Uploaded File",
            lec_no=int(lec_no) if lec_no else None,
            status='analyzing'
        )

        # 2. Check if URL is a YouTube video (only if URL is present).
        if url:
            video_id = extract_youtube_video_id(url)
            if video_id:
                transcript = get_youtube_transcript(video_id)
                if transcript:
                    try:
                        notes_data = generate_youtube_notes(url, video_id, transcript, resource.lec_no)
                        resource.title = notes_data['title']
                        resource.summary = notes_data['summary']
                        resource.tags = notes_data['tags']
                        resource.notes = notes_data
                        resource.status = 'done'
                        resource.save()
                        return Response(ResourceSerializer(resource).data, status=status.HTTP_201_CREATED)
                    except Exception as e:
                        logger.error(f"Failed to generate YouTube transcript notes: {e}")

        # 3. Call Anthropic Claude API or Fallback to Mock Notes Generator
        api_key = settings.ANTHROPIC_API_KEY
        # If it's a file upload, or no key, we fallback to Mock notes
        if file_obj or not api_key or api_key == 'your_api_key_here' or api_key == '':
            try:
                # Generate mock notes based on label/topic
                notes_data = generate_mock_notes(label, label, resource.lec_no)
                resource.title = notes_data['title']
                resource.summary = notes_data['summary']
                resource.tags = notes_data['tags']
                resource.notes = notes_data
                resource.status = 'done'
                resource.save()
                return Response(ResourceSerializer(resource).data, status=status.HTTP_201_CREATED)
            except Exception as e:
                resource.status = 'error'
                resource.save()
                return Response({
                    'error': f'Mock generation failed: {str(e)}',
                    'resource': ResourceSerializer(resource).data
                }, status=status.HTTP_200_OK)

        try:
            # Extract hostname for the prompt
            from urllib.parse import urlparse
            hostname = urlparse(url).netloc.replace('www.', '')
            topic_hint = f'The resource is related to Lecture {lec_no}: "{TOPICS[lec_no]}"' if lec_no else ''
            custom_label = f'The user labeled it: "{label}"' if label else ''

            prompt = f"""You are an expert study notes generator. A student shared this URL: {url}
The website domain is: {hostname}
{topic_hint}
{custom_label}

Based on the URL and domain, intelligently infer what this resource likely contains and generate comprehensive study notes as if you've read the page. Respond with ONLY valid JSON (no markdown, no backticks):

{{
  "title": "short descriptive title of the resource",
  "summary": "2-3 sentence overview of what this resource teaches",
  "tags": ["tag1","tag2","tag3"],
  "sections": [
    {{
      "heading": "section heading",
      "content": "detailed explanation paragraph",
      "keyPoints": ["point 1", "point 2", "point 3"]
    }}
  ],
  "keyTerms": [
    {{"term": "term name", "definition": "clear definition"}}
  ],
  "practiceIdeas": ["practice idea 1", "practice idea 2", "practice idea 3"],
  "relatedTopics": ["topic 1", "topic 2"]
}}"""

            # Initialize Anthropic Client
            client = Anthropic(api_key=api_key)
            message = client.messages.create(
                model="claude-3-5-sonnet-20241022",
                max_tokens=2000,
                messages=[
                    {"role": "user", "content": prompt}
                ]
            )

            # Extract response text
            raw_text = message.content[0].text.strip()
            if raw_text.startswith("```"):
                lines = raw_text.splitlines()
                if lines[0].startswith("```"):
                    lines = lines[1:]
                if lines[-1].startswith("```"):
                    lines = lines[:-1]
                raw_text = "\n".join(lines).strip()

            # Parse JSON to verify correctness
            notes_data = json.loads(raw_text)

            # Update resource fields
            resource.title = notes_data.get('title', label or hostname)
            resource.summary = notes_data.get('summary', 'Notes successfully generated.')
            resource.tags = notes_data.get('tags', ['study', hostname])
            resource.notes = notes_data
            resource.status = 'done'
            resource.save()

            return Response(ResourceSerializer(resource).data, status=status.HTTP_201_CREATED)

        except Exception as e:
            logger.exception("Failed to analyze resource using Claude API")
            resource.status = 'error'
            resource.save()
            return Response({
                'error': f'Analysis failed: {str(e)}',
                'resource': ResourceSerializer(resource).data
            }, status=status.HTTP_200_OK)
