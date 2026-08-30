Act as a Senior Full Stack Engineer and QA Engineer.

Your task is to thoroughly inspect, integrate, test, and fix the complete application including:

- Backend
- Frontend
- APIs
- Database integration
- Authentication
- Redis
- Elasticsearch
- Booking flow
- Error handling
- Frontend ↔ Backend integration

Do not just review the code. Actually trace the complete application flow and identify broken, missing, disconnected, or inconsistent functionality.

====================================================
1. PROJECT UNDERSTANDING
====================================================

First inspect the complete project structure and understand:

- Backend architecture
- Frontend architecture
- API routes
- Database schema
- Authentication flow
- User roles
- Booking flow
- Redis usage
- Elasticsearch usage
- Environment variables
- Docker configuration

Create a clear understanding of how data flows:

Frontend
   ↓
API Request
   ↓
Authentication Middleware
   ↓
Controller
   ↓
Service
   ↓
Database / Redis / Elasticsearch
   ↓
Response
   ↓
Frontend UI

====================================================
2. BACKEND API AUDIT
====================================================

Check every backend API endpoint.

For each API verify:

- Route exists
- HTTP method is correct
- Controller is connected
- Service logic works
- Database query works
- Proper request validation exists
- Proper response format exists
- Proper error handling exists
- Authentication middleware is applied where required
- Authorization is applied where required
- API does not expose sensitive information

Test APIs for:

- Valid request
- Invalid request
- Missing required fields
- Invalid authentication token
- Missing authentication token
- Unauthorized access
- Database failure
- Duplicate data
- Edge cases

Identify APIs that exist in backend but are not used by frontend.

Identify frontend API calls that point to missing or incorrect backend endpoints.

Fix all mismatches.

====================================================
3. FRONTEND ↔ BACKEND INTEGRATION
====================================================

Check every frontend feature.

For each frontend page/component:

- Identify which API it calls
- Verify the API endpoint exists
- Verify request payload matches backend expectation
- Verify response structure matches frontend expectation
- Verify loading states
- Verify error states
- Verify empty states
- Verify authentication handling
- Verify token is correctly attached to requests

Check for:

- Incorrect API URLs
- Wrong HTTP methods
- Incorrect request body
- Incorrect field names
- Incorrect response parsing
- Missing loading states
- Missing error handling
- Broken navigation
- Broken buttons
- Dead UI elements

Fix all integration issues.

====================================================
4. AUTHENTICATION IS MANDATORY
====================================================

IMPORTANT BUSINESS RULE:

A user MUST NOT be able to create a booking without logging in.

Booking is a protected operation.

Implement and verify the following:

PUBLIC:
- Browse products
- Search products
- View product details
- View categories

PROTECTED:
- Add booking
- Create booking
- Confirm booking
- View personal bookings
- Cancel booking
- Payment-related actions
- Profile-related actions

If an unauthenticated user clicks:

"Book Now"
"Add Booking"
"Confirm Booking"

Then:

1. Do NOT create the booking.
2. Do NOT call the booking creation API without authentication.
3. Redirect the user to the Login page.
4. Preserve the intended action if possible.
5. After successful login, allow the user to continue.

Backend must ALSO enforce this.

Even if someone directly calls the API using Postman:

POST /booking

without authentication →

Return:

401 Unauthorized

Never rely only on frontend protection.

Implement authentication protection at BOTH levels:

Frontend Route Protection
+
Backend Authentication Middleware

====================================================
5. BOOKING FLOW TEST
====================================================

Test the complete booking journey.

Scenario 1:

Guest User
   ↓
Browse Products
   ↓
Select Product
   ↓
Click Book Now
   ↓
Redirect to Login
   ↓
Login Successfully
   ↓
Return to Booking Flow
   ↓
Create Booking
   ↓
Booking Saved in Database
   ↓
Booking Confirmation Displayed

Scenario 2:

Guest User
   ↓
Directly call Booking API
   ↓
Expect 401 Unauthorized

Scenario 3:

Authenticated User
   ↓
Create Booking
   ↓
Validate Product Availability
   ↓
Validate Booking Data
   ↓
Create Booking
   ↓
Store in Database
   ↓
Return Correct Response

Check for duplicate booking creation caused by:

- Double clicking button
- Page refresh
- API retry
- Slow network

Prevent duplicate bookings where necessary.

====================================================
6. LOGIN FLOW
====================================================

Test:

- Registration
- Login
- Logout
- Invalid password
- Invalid email
- Missing credentials
- Expired token
- Invalid token
- Refresh token flow if implemented
- Session persistence
- Protected route access

Verify:

After login:

- Token is stored securely
- Token is attached to protected API requests
- User state is updated
- Protected pages become accessible

After logout:

- Token is removed
- User state is cleared
- Protected routes are inaccessible
- Booking API cannot be called without login

====================================================
7. DATABASE CHECK
====================================================

Inspect database integration.

Verify:

- Database connection works
- Prisma/ORM configuration is correct
- Models match application requirements
- Relationships are correct
- Foreign keys work
- User → Booking relationship works
- Product → Booking relationship works

Check for:

- Missing migrations
- Schema mismatches
- Incorrect field names
- Null handling problems
- Duplicate records
- Missing indexes

Do not delete existing production-like data.

====================================================
8. REDIS CHECK
====================================================

Verify Redis integration.

Check:

- Redis connection
- Redis fallback behavior
- Cache usage
- Cache invalidation
- Redis failures do not crash the application unnecessarily

If Redis is optional, ensure application gracefully falls back.

Test:

Redis running → application works

Redis unavailable → application handles failure gracefully

====================================================
9. ELASTICSEARCH CHECK
====================================================

Verify Elasticsearch integration.

Check:

- Elasticsearch connection
- Index creation
- Data indexing
- Search functionality
- Fuzzy search
- Search fallback

Test:

Elasticsearch available → use Elasticsearch search

Elasticsearch unavailable → fallback search works

Do not allow Elasticsearch failure to crash the entire backend.

====================================================
10. API HEALTH CHECK
====================================================

Verify all services:

Backend API
Redis
Elasticsearch
Database

Test endpoints such as:

GET /health

Ensure the response clearly shows service status.

Example:

{
  "status": "healthy",
  "database": "connected",
  "redis": "connected",
  "elasticsearch": "connected"
}

If a service is optional, report degraded status instead of crashing.

====================================================
11. END-TO-END TESTING
====================================================

Perform complete user journey testing.

Test:

1. Open application
2. Browse products
3. Search products
4. View product details
5. Try booking without login
6. Confirm redirect to login
7. Login
8. Return to booking
9. Create booking
10. Verify database record
11. Verify booking appears in user dashboard
12. Logout
13. Try accessing booking page
14. Confirm access is denied

====================================================
12. FIX ISSUES
====================================================

For every issue found:

1. Explain the root cause
2. Fix the issue
3. Avoid unnecessary rewrites
4. Preserve existing architecture where possible
5. Test the fix

Do not blindly modify working code.

====================================================
13. FINAL REPORT
====================================================

After completing the audit, provide a structured report:

### Architecture Summary

Explain how frontend, backend, database, Redis, and Elasticsearch interact.

### APIs Tested

List:

- Working APIs
- Broken APIs found
- APIs fixed

### Authentication

Confirm:

- Protected routes
- Backend middleware
- Unauthorized booking prevention

### Booking Flow

Confirm whether:

Guest → Booking → Login Redirect

works correctly.

### Integration Issues Fixed

List every frontend/backend mismatch fixed.

### Remaining Issues

Clearly mention anything that could not be fixed.

### Test Results

Provide:

PASS / FAIL

for:

- Backend
- Database
- Redis
- Elasticsearch
- Authentication
- Frontend integration
- Booking flow
- Unauthorized booking prevention

IMPORTANT:
Do not claim something works without testing or tracing the actual implementation.

Authentication and booking protection are critical requirements.

A BOOKING MUST NEVER BE CREATED WITHOUT A VALID AUTHENTICATED USER.