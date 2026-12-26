# Online Examination System (AWS Serverless Cloud Architecture)

A cloud-native Online Examination System built with **React**, **Node.js**, **AWS Lambda**, **Amazon DynamoDB**, and **Amazon S3**.

## Cloud Stack

- **Compute:** AWS Lambda (Node.js 20) + Amazon API Gateway (`infrastructure/template.yaml`)
- **Database:** Amazon DynamoDB (`OnlineExam_Users`, `OnlineExam_Exams`, `OnlineExam_Questions`, `OnlineExam_Attempts`)
- **Object Storage:** Amazon S3 (`ExamAssetsBucket` for question diagrams, student uploads, and JSON score reports via Presigned URLs + S3 ObjectCreated event trigger)
- **Frontend:** React + Vite (`frontend/`)

## Local Development (Docker LocalStack)

1. Start LocalStack (`DynamoDB` + `S3` on port `4566`):
   ```bash
   docker compose -f infrastructure/docker-compose.yml up -d
   ```
2. Configure and initialize the backend:
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run db:init
   npm run db:seed
   npm start
   ```
3. Backend runs at `http://localhost:4000` (health check: `GET /health`).
4. Start the React frontend in a second terminal:
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

## Seeded Demo Accounts

- **Admin:** `admin@exam.edu` / `Password123!`
- **Instructor:** `instructor@exam.edu` / `Password123!`
- **Student:** `student@exam.edu` / `Password123!`

## AWS Deployment (SAM)

```bash
cd infrastructure
sam build
sam deploy --guided
```
