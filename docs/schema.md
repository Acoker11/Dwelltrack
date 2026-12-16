# DwellTrack Database Schema (Version 1)

Three models: **User**, **Property** and **MaintenanceRequest**. Each property is one rentable unit in Version 1.

## User

Custom user model that extends Django's built-in user (`AbstractUser`).

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| first_name | Text | Yes | |
| last_name | Text | Yes | |
| email | Email, **unique** | Yes | Used to log in and to identify each person |
| password | Hashed text | Yes | Django hashes it automatically |
| role | Choice: `landlord`, `tenant` | Yes | Chosen at registration |
| property | Link → Property | No | Tenants only; set from the property code at registration. Becomes empty if the property is deleted |

## Property

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| owner | Link → User (landlord) | Yes | One landlord, many properties. Deleted if the landlord is deleted |
| address | Text | Yes | |
| city | Text | Yes | |
| state | Text | Yes | 2-letter US state code (50 states plus DC), checked by the API. Stored in uppercase |
| zip_code | Text | Yes | Text, not a number, so leading zeros are kept |
| square_feet | Whole number | No | Size of the apartment |
| num_bedrooms | Whole number | Yes | Used for the HUD fair market rent lookup |
| monthly_rent | Decimal | Yes | Never a float for money |
| rent_due_day | Whole number, 1–28 | Yes | Day of the month, so it works in every month and every year |
| property_code | Text, **unique** | Yes | Generated automatically; tenants enter it to register |
| county_code | Text | No | Filled in automatically from the Census Geocoder |

## MaintenanceRequest

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| property | Link → Property | Yes | Deleted if the property is deleted |
| submitted_by | Link → User (tenant) | No | Becomes empty if the tenant is deleted, so the request stays |
| subject | Text | Yes | |
| description | Long text | Yes | |
| priority | Choice: `low`, `medium`, `urgent` | Yes | Set by the tenant |
| status | Choice: `open`, `in_progress`, `resolved` | Yes | Starts as `open`; changed by the landlord only |
| submit_time | Date and time | Yes | Set automatically when created |
| resolved_time | Date and time | No | Set when the status becomes `resolved` |

## Relationships

- A landlord (User) **has many** Properties.
- A Property **has many** tenants (Users). In Version 1 there is usually one.
- A Property **has many** MaintenanceRequests.
- A tenant (User) **has many** MaintenanceRequests they submitted.

## What happens on delete

| When this is deleted... | ...this happens | Django |
| --- | --- | --- |
| Landlord | Their properties are deleted | `on_delete=CASCADE` on `Property.owner` |
| Property | Its requests are deleted | `on_delete=CASCADE` on `MaintenanceRequest.property` |
| Property | Its tenant stays but is unlinked | `on_delete=SET_NULL` on `User.property` |
| Tenant | Their requests stay, with no submitter | `on_delete=SET_NULL` on `MaintenanceRequest.submitted_by` |
| Request | Tenants can delete only while `open`; after that it stays as history | Checked in the API, not the model |

## Notes for building

1. **Log in with email.** Django's default user logs in with a username, so the custom User model must switch login to email.
2. **Create the custom User model before the first migration.** Changing the user model afterward is painful.

## Later versions (not in Version 1)

- **Unit:** moves monthly rent, due day and the tenant link off Property
- **Photo on requests:** stored in Cloudinary, with only the image link saved in the database
- **Lease documents**
