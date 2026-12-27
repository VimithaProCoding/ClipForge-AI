# ClipForge-AI (v1)
Video-to-Reel application built with Express, SQlite3, Python/FFmpeg scripts, and React/Vite


# Frontend
- Routes(URL)
    - /          | Public        -> pages/HomePage.tsx  (Ladning/overview + "New Project")

    - /login     | Public        -> pages/LoginPage.tsx
    
    - /register  | Public        -> pages/RegisterPage.tsx
    
    - /jobs      | Protected     -> pages/JobsPage.tsx  (All jobs list(status, progress, filters))

    - /jobs/new  | Protected     -> pages/NewJobPage.tsx  (Upload video)
    
    - /jobs/:id  | Protected     -> pages/JobDetailPage.tsx  (Single job polling, log/error, download)

    <!-- - /settings  | Protected     -> pages/SettingsPage.tsx -->


# Backend
 - Server, Routes, Controllers, Services, Middlwares, Config, Database

    ## server
      1. Express app
      2. Middleware order 
      3. API routes/mout
      4. Static files + SPA Fallback(return index)

    ## Routes
      - auth.routes.js   -> login, register, refresh(JWT), logout
          * "routes table.png"

      - jobs.routes.js   -> listJobs, createJob, getJob, downloadJob

    ## Controllers
      - auth.controller.js  -> create cookie with auth.service.js
      - jobs.controller.js  -> create job with jobs.service.js and trigger pipeline.service.js - 202
          * createJob, listJob, getJob, downloadJob

    ## Services
      - auth.service.js           ->
          * registerUser({email, password}) duplicate email check, password hash(argon2), insert user
          * loginUser({email, password}) verify, create access_token + refresh_token
          * logOutUser() cookie clear karanawa.
          * token helper functions...

      - jobs.service.js           ->
          * createQueuedJob({userId, inputFile})  insert row, return jobId
          * listJobsByUser(userId) ...
          * getOwnedJob(jobId, userId) - IDOR guard: user_id match nathan null 404.
          * updateJobProgress(jobId, {status, progress, message, outputFile, errorMessage}) meka pipline.service.js walata.

      - token.service.js
          * signAccessToken(user)
          * verifyAccessToken(token) jwt.verify + payload return
          * generateRefreshToken() crypto.randomBytes 64
          * hashToken(rawToken) ...

      - process-runner.service.js -> scripts handle helper
      - pipeline.service.js       -> Run py-scripts and update using jobs.service.js(updateJobProgress)

    ## Middlewares
      - auth.middleware.js
          * requireAuth({req, res, next}) get token in Authorization and attech token.service.js(verifyAccessToken) (HttpOnly-cookie)
          * requireAdmin("admin") check role in tokenRole

      - upload.middleware.js
          * uploadVideo() multer + fileFilter([".mp4", ".mov", ".mkv", ".webm"])

      -  rateLimit.middleware.js
          * authLimiter() limit with 15mini -> 10requests  for stop brute-fore
          * uploadLimiter() limit 15min -> 10uploads for stop job spam
          * add to login, register, upload

      - error.middleware.js
          * (err, req, res, next)
          * Multer errors, Custom(if err.statusCode 4xx -> send error)
          * if 500 errors errorId and keep in server log ... and send genaric message(something went wrong)

    ## config
        - env.js, ...
        - PORT, NODE_ENV(development, production), JWT_SECRET, REFRESH_SECRET
        - ACCESS_TOKEN_TTL(15m), REFRESH_TOKEN_TTL_DAYS(7)
        - DB_PATH, UPLOAD_DIR, TEMP_DIR, OUTPUT_DIR 

    ## Database
      - Tables -> users, jobs, refresh_tokens
      - think & design...