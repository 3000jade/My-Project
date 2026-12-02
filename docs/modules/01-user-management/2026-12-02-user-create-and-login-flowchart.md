---
module: 01-user-management
date: 2026-12-02
status: Active Reference
affected_files:
  - frontend/src/pages/auth/RegisterPage.jsx
  - frontend/src/pages/auth/LoginPage.jsx
  - frontend/src/components/auth/SmartAuthFlow.jsx
  - backend/src/routes/auth.routes.ts
  - backend/src/controllers/auth.controller.ts
  - backend/src/services/auth.service.ts
  - backend/src/services/otp.service.ts
  - backend/src/services/session.service.ts
---

# User Account Creation & Login Flowcharts

> **Platform:** Human Shelter Realty (`CP_kerby`)  
> **Module:** 01 — User Management & Authentication  
> **Document Type:** Functional Flowchart & Reference Guide  
> **Date:** 2026-12-02  
> **Status:** Active Reference  

---

## Table of Contents

1. [Overview & Key Files](#1-overview--key-files)
2. [User Account Creation (Sign Up) Flow](#2-user-account-creation-sign-up-flow)
3. [User Login Flow](#3-user-login-flow)
4. [Role-Based Dashboard Redirects](#4-role-based-dashboard-redirects)

---

## 1. Overview & Key Files

This document maps how users **create a new account** and **log in** across the frontend and backend. Both flows support standard email-based access as well as **Continue with Google**.

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Frontend (Sign Up)** | `frontend/src/pages/auth/RegisterPage.jsx` | Multi-step client registration UI (email, 6-digit code, phone, name, password, Google sign-up) |
| **Frontend (Login)** | `frontend/src/pages/auth/LoginPage.jsx` | Entry page that renders `SmartAuthFlow` |
| **Frontend (Login Flow)** | `frontend/src/components/auth/SmartAuthFlow.jsx` | Login form, input checks, "Remember me", Google sign-in, and role redirects |
| **Backend (Routes)** | `backend/src/routes/auth.routes.ts` | Defines `/api/auth/*` endpoints with rate limiting and input validation |
| **Backend (Controller)** | `backend/src/controllers/auth.controller.ts` | Handles email checks, OTP steps, account creation, login, and Google auth |
| **Backend (Auth Service)** | `backend/src/services/auth.service.ts` | Signs users in/up via Supabase Auth and loads user profiles |
| **Backend (OTP Service)** | `backend/src/services/otp.service.ts` | Generates, checks, and expires 6-digit email codes and 15-minute verification tickets |
| **Backend (Sessions)** | `backend/src/services/session.service.ts` | Creates and tracks active login sessions (device, browser, and IP) |

---

## 2. User Account Creation (Sign Up) Flow

### 2.1 Flowchart

```mermaid
flowchart TD
    Start(["User opens Sign Up page (/register)"]) --> Choice{"Choose sign-up method"}

    subgraph GoogleSignUp["Google Sign-Up Path"]
        GToken["Google verifies identity"]
        GBackend["POST /api/auth/google - Verify token & create/find account"]
        GValid{"Token valid?"}
        GError["Show Google sign-in error"]
    end

    subgraph EmailSignUp["Email + 6-Digit Code Sign-Up Path"]
        EnterEmail["Step 1: Enter email address"]
        CheckEmail["POST /api/auth/identify - Check if email is already used"]
        EmailStatus{"Email status?"}
        ExistsMsg["Show 'Account already exists' with link to Login"]
        InviteMsg["Prompt user to open their Broker Agent Invite link"]
        SendOTP["POST /api/auth/register-otp/initiate - Send 6-digit code"]
        EnterOTP["Step 2: Enter 6-digit code"]
        VerifyOTP{"POST /api/auth/register-otp/verify-email - Code valid?"}
        OTPError["Show error (retry or resend after 60s)"]
        IssueTicket["Issue 15-minute verified ticket"]
        EnterPhone["Step 3: Enter phone number"]
        EnterName["Step 4: Enter full name"]
        EnterPass["Step 5: Create password"]
        CompleteAPI["POST /api/auth/register-otp/complete - Create user & save profile"]
        CreatedOK{"Account created?"}
        RegError["Show error message"]
    end

    Choice -- "Continue with Google" --> GToken
    GToken --> GBackend
    GBackend --> GValid
    GValid -- "No" --> GError
    GValid -- "Yes" --> CreateSession

    Choice -- "Email sign-up" --> EnterEmail
    EnterEmail --> CheckEmail
    CheckEmail --> EmailStatus
    EmailStatus -- "Already exists" --> ExistsMsg
    EmailStatus -- "Has broker invite" --> InviteMsg
    EmailStatus -- "Brand new email" --> SendOTP
    SendOTP --> EnterOTP
    EnterOTP --> VerifyOTP
    VerifyOTP -- "No" --> OTPError
    OTPError --> EnterOTP
    VerifyOTP -- "Yes" --> IssueTicket
    IssueTicket --> EnterPhone
    EnterPhone --> EnterName
    EnterName --> EnterPass
    EnterPass --> CompleteAPI
    CompleteAPI --> CreatedOK
    CreatedOK -- "No" --> RegError
    CreatedOK -- "Yes" --> CreateSession

    CreateSession["Create active session in SessionService"] --> Success(["Show success & open /client/dashboard"])
```

### 2.2 Step-by-Step Breakdown

| Step | Action | Endpoint | What Happens on Error |
| :---: | :--- | :--- | :--- |
| **1** | Enter email address | `POST /api/auth/identify` | If the email already exists, prompts the user to log in. If it has a broker invite, tells the user to open their invite link. |
| **2** | Send 6-digit code | `POST /api/auth/register-otp/initiate` | Shows an error if the email is invalid or already registered. |
| **3** | Verify 6-digit code | `POST /api/auth/register-otp/verify-email` | Shows an error if the code is wrong or expired; user can resend a new code after a 60-second cooldown. |
| **4** | Enter phone, full name, and password | *(Client-side steps)* | Checks that the phone has at least 7 digits, the name has at least 2 characters, and the password meets strength rules. |
| **5** | Finish account creation | `POST /api/auth/register-otp/complete` | If the 15-minute verification ticket expired, asks the user to verify their email again. |
| **6** | Start session & redirect | *(Handled in Step 5)* | Signs the user in as a verified `client`, creates an active session, and opens `/client/dashboard`. |

---

## 3. User Login Flow

### 3.1 Flowchart

```mermaid
flowchart TD
    Start(["User opens Login page (/login)"]) --> Choice{"Choose login method"}

    subgraph GoogleLogin["Google Login Path"]
        GAuth["Google verifies identity"]
        GBackend["POST /api/auth/google - Verify Google token"]
        GCheck{"Token valid?"}
        GFail["Show Google sign-in error"]
    end

    subgraph EmailLogin["Email & Password Login Path"]
        EnterCreds["Enter email & password (+ optional 'Remember me')"]
        ClientCheck{"Email format valid & password filled?"}
        FormError["Show field error ('Check your details')"]
        ServerAuth["POST /api/auth/login - Verify credentials with Supabase Auth"]
        CredsOK{"Credentials match?"}
        LoginError["Show error + 'Forgot password' link"]
        FetchProfile["Look up role & full name from profiles table"]
    end

    Choice -- "Continue with Google" --> GAuth
    GAuth --> GBackend
    GBackend --> GCheck
    GCheck -- "No" --> GFail
    GCheck -- "Yes" --> StartSession

    Choice -- "Email & Password" --> EnterCreds
    EnterCreds --> ClientCheck
    ClientCheck -- "No" --> FormError
    FormError --> EnterCreds
    ClientCheck -- "Yes" --> ServerAuth
    ServerAuth --> CredsOK
    CredsOK -- "No" --> LoginError
    LoginError --> EnterCreds
    CredsOK -- "Yes" --> FetchProfile
    FetchProfile --> StartSession

    StartSession["Create active session in SessionService (records device & IP)"] --> Remember{"'Remember me' checked?"}
    Remember -- "Yes" --> SaveEmail["Save email for next visit"]
    Remember -- "No" --> ClearEmail["Clear saved email"]

    SaveEmail --> ReturnCheck
    ClearEmail --> ReturnCheck

    ReturnCheck{"Valid returnUrl allowed for user's role?"}
    ReturnCheck -- "Yes" --> GoReturn(["Open requested page"])
    ReturnCheck -- "No" --> RoleRoute{"User role?"}

    RoleRoute -- "admin" --> AdminDash(["/admin/cms"])
    RoleRoute -- "broker" --> BrokerDash(["/broker/dashboard"])
    RoleRoute -- "agent" --> AgentDash(["/agent/dashboard"])
    RoleRoute -- "client" --> ClientDash(["/client/dashboard"])
```

### 3.2 Step-by-Step Breakdown

| Step | Action | Endpoint | What Happens on Error |
| :---: | :--- | :--- | :--- |
| **1** | Check form inputs | *(Client-side validation)* | Highlights missing or invalid email/password fields before sending any request. |
| **2** | Verify user identity | `POST /api/auth/login` or `POST /api/auth/google` | Returns `401` on wrong email/password and shows a friendly error with a **Forgot password** link. |
| **3** | Load profile & create session | `AuthService.signIn` → `SessionService.createSession` | Records the user's device, browser, and IP address, and returns access and refresh tokens. |
| **4** | Remember email preference | *(Local browser storage)* | Saves the email address if **Remember me** is checked, or clears it if unchecked. |
| **5** | Redirect to portal | *(Client-side router)* | Opens the original requested page (if allowed for that role) or sends the user to their default dashboard. |

---

## 4. Role-Based Dashboard Redirects

After a successful sign-up or login, the app sends each user to the home page that matches their role:

| Role | Default Landing Route | Notes |
| :--- | :--- | :--- |
| **`admin`** | `/admin/cms` | Can also return to any valid `returnUrl` |
| **`broker`** | `/broker/dashboard` | Can return to a `returnUrl` starting with `/broker` |
| **`agent`** | `/agent/dashboard` | Can return to a `returnUrl` starting with `/agent` |
| **`client`** | `/client/dashboard` | Default role for self-registered users; can return to `/client` routes |
