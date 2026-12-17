# DwellTrack Version 1: User Stories

Each story reads: "As a [user], I want [action], so that [reason]."
Screen numbers refer to `docs/wireframes.png`.

## Accounts (screens 1, 2, 3)

1. **Landlord registers.** As a landlord, I want to register with a confirm-password field, so that I can start using DwellTrack.
   - Done when: an account is created; mismatched passwords show an error; a duplicate email is rejected.

2. **Tenant registers with a property code.** As a tenant, I want to register with the property code from my landlord, so that my account is linked to the right property.
   - Done when: a wrong code is rejected; a valid code links my account to that property.

3. **Log in and log out.** As a landlord or tenant, I want to log in and log out, so that only I can use my account.
   - Done when: correct details open my home screen; wrong details show an error; logging out returns me to Log in.

4. **Edit my account.** As a landlord or tenant, I want to edit my name, email or password, so that my account stays current.
   - Done when: changes still show after a refresh.

## Landlord: properties (screens 4, 5, 6)

5. **Add a property.** As a landlord, I want to add a property with its address, bedrooms, rent and rent due day, so that I can manage it and give my tenant its code.
   - Done when: the property appears with its own unique property code.

6. **See my properties.** As a landlord, I want to see my properties, or a prompt to add my first one, so that I can get started right away.
   - Done when: a new account sees "Add your first property"; after adding one, its card appears.

7. **Edit or delete a property.** As a landlord, I want to edit or delete a property, so that my records stay accurate.
   - Done when: edits save; deleting a property also removes its requests.

8. **Compare my rent to fair market rent.** As a landlord, I want to see my rent next to HUD's fair market rent for the area, so that I know whether I'm pricing fairly.
   - Done when: both numbers show on the property page; if HUD is unavailable, the page still loads.

## Tenant (screens 7, 8)

9. **See my rent.** As a tenant, I want to see my rent amount and due date, so that I know what I owe and when.
   - Done when: my home screen shows both.

10. **Submit a request.** As a tenant, I want to submit a request with a title, description and priority, so that my landlord knows what needs fixing.
    - Done when: the request appears as Open for me and for my landlord.

11. **See my requests.** As a tenant, I want to see only my own requests and their status, so that I know whether my problem is being handled.
    - Done when: I never see another tenant's requests.

12. **Edit or delete my request.** As a tenant, I want to edit or delete my request while it is still Open, so that I can fix mistakes.
    - Done when: editing and deleting are blocked once the status is no longer Open.

## Landlord: requests (screen 5)

13. **See requests for my properties.** As a landlord, I want to see every request for my properties, so that nothing gets forgotten.
    - Done when: each property lists its own requests.

14. **Update a request's status.** As a landlord, I want to change a request's status from Open to In progress to Resolved, so that my tenant can follow progress.
    - Done when: the tenant sees the new status.

## Security (everything)

15. **Keep my data private.** As a landlord or tenant, I want my data visible only to me, so that other users can't see or change it.
    - Done when: opening another user's property or request by typing its URL returns "not found."

16. **Limit repeated attempts.** As the site owner, I want repeated login, registration and token-refresh attempts limited, so that passwords can't be guessed by a script.
    - Done when: more than 20 login, register or refresh calls in a minute from one IP returns 429 with a `Retry-After` header, and the rest of the API still works.
    - Done when: a logged-in user who sends more than 1000 requests in a day gets 429 until older requests age out of the window.
    - Done when: the login and register pages show "Too many attempts. Please wait a minute and try again."

## How the stories cover the grading

| Requirement | Stories |
| --- | --- |
| CRUD resource 1: Property | 5 (create), 6 (read), 7 (update, delete) |
| CRUD resource 2: Maintenance Request | 10 (create), 11 and 13 (read), 12 and 14 (update), 12 (delete) |
| Authentication | 1, 2, 3, 4, 15, 16 |
| Two external APIs (Census + HUD) with Redis | 8 |
