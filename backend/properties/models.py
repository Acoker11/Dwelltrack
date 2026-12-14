import secrets

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

def generate_property_code():
    #makes a unique code like DT-4F9A2C (DT means dwelltracker) that tenants enter to register after receiving invitation link from landlord.
    while True:
        code = f"DT-{secrets.token_hex(3).upper()}"
        if not Property.objects.filter(property_code=code).exists():
            return code

class Property(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="properties",
    )
    address = models.CharField(max_length=200)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    zip_code = models.CharField(max_length=10)
    square_feet = models.PositiveBigIntegerField(null=True, blank=True)
    num_bedrooms = models.PositiveIntegerField()
    monthly_rent = models.DecimalField(max_digits=8, decimal_places=2)
    rent_due_day = models.PositiveIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(28)]
    )
    property_code = models.CharField(max_length=12, unique=True, editable=False)
    county_code = models.CharField(max_length=5, null=True, blank=True)
    
    def save(self, *args, **kwargs):
        if not self.property_code:
            self.property_code = generate_property_code()
        super().save(*args, **kwargs)
        
    def __str__(self):
        return f"{self.address}, {self.city}"
    
class MaintenanceRequest(models.Model):
    class Priority(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        URGENT = "urgent", "Urgent"
    
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "In_progress"
        RESOLVED = "resolved", "Resolved"
        
    property = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name="maintenance_requests",
    )
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="maintenance_request"
    )
    subject = models.CharField(max_length=200)
    description = models.TextField()
    priority = models.CharField(
        max_length=10, choices=Priority.choices, default=Priority.MEDIUM
    )
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.OPEN
    )
    submit_time = models.DateTimeField(auto_now_add=True)
    resolved_time = models.DateTimeField(null=True, blank=True)
    
    def save(self, *args, **kwargs):
        if self.status == self.Status.RESOLVED and self.resolved_time is None:
            self.resolved_time = timezone.now()
        elif self.status != self.Status.RESOLVED:
            self.resolved_time = None
        super().save(*args, **kwargs)
        
    class Meta:
        ordering = ["-submit_time"] # this shows newest requests first
        
    def __str__(self):
        return f"{self.subject} ({self.status})"
        
# Create your models here.
