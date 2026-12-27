require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { DescribeTableCommand } = require("@aws-sdk/client-dynamodb");
const { HeadBucketCommand } = require("@aws-sdk/client-s3");
const { rawDynamoClient, TABLES } = require("./lib/dynamoClient");
const { s3Client, S3_BUCKET_NAME } = require("./lib/s3Client");

const registerHandler = require("./handlers/auth/register").handler;
const loginHandler = require("./handlers/auth/login").handler;
const meHandler = require("./handlers/auth/me").handler;
const updateProfileHandler = require("./handlers/auth/updateProfile").handler;
const changePasswordHandler = require("./handlers/auth/changePassword").handler;
const forgotPasswordRequestHandler =
  require("./handlers/auth/forgotPasswordRequest").handler;
const resetPasswordHandler = require("./handlers/auth/resetPassword").handler;
const createExamHandler = require("./handlers/exams/createExam").handler;
const listExamsHandler = require("./handlers/exams/listExams").handler;
const getExamHandler = require("./handlers/exams/getExam").handler;
const updateExamHandler = require("./handlers/exams/updateExam").handler;
const deleteExamHandler = require("./handlers/exams/deleteExam").handler;
const getAnalyticsHandler = require("./handlers/exams/getAnalytics").handler;
const getLeaderboardHandler =
  require("./handlers/exams/getLeaderboard").handler;
const addQuestionHandler = require("./handlers/questions/addQuestion").handler;
const updateQuestionHandler =
  require("./handlers/questions/updateQuestion").handler;
const deleteQuestionHandler =
  require("./handlers/questions/deleteQuestion").handler;
const importQuestionsHandler =
  require("./handlers/questions/importQuestionsFromS3").handler;
const getUploadUrlHandler =
  require("./handlers/questions/getUploadUrl").handler;
const uploadDirectHandler =
  require("./handlers/questions/uploadDirectToS3").handler;
const startAttemptHandler = require("./handlers/attempts/startAttempt").handler;
const saveProgressHandler = require("./handlers/attempts/saveProgress").handler;
const submitExamHandler = require("./handlers/attempts/submitExam").handler;
const getResultsHandler = require("./handlers/attempts/getResults").handler;
const getResultDetailHandler =
  require("./handlers/attempts/getResultDetail").handler;
const listAuditLogsHandler = require("./handlers/audit/listAuditLogs").handler;
const adminOverviewHandler =
  require("./handlers/admin/getSystemOverview").handler;
const adminListUsersHandler = require("./handlers/admin/listUsers").handler;
const adminCreateUserHandler = require("./handlers/admin/createUser").handler;
const adminUpdateUserHandler = require("./handlers/admin/updateUser").handler;
const adminDeleteUserHandler = require("./handlers/admin/deleteUser").handler;
const instructorListStudentsHandler =
  require("./handlers/instructor/listStudents").handler;
const instructorUpdateStudentHandler =
  require("./handlers/instructor/updateStudent").handler;

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

/**
 * Adapts Express req/res to an API Gateway Lambda proxy event.
 */
function adaptLambda(handler) {
  return async (req, res) => {
    const event = {
      headers: req.headers,
      pathParameters: req.params,
      queryStringParameters: req.query,
      body: req.body ? JSON.stringify(req.body) : null,
    };

    const result = await handler(event);
    if (result.headers) {
      Object.entries(result.headers).forEach(([k, v]) => res.setHeader(k, v));
    }
    res.status(result.statusCode || 200).send(result.body);
  };
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "online-exam-lambda-local" });
});

app.get("/health/status", async (_req, res) => {
  const [dynamodbResult, s3Result] = await Promise.allSettled([
    rawDynamoClient.send(
      new DescribeTableCommand({
        TableName: TABLES.USERS,
      }),
    ),
    s3Client.send(
      new HeadBucketCommand({
        Bucket: S3_BUCKET_NAME,
      }),
    ),
  ]);

  const dynamodb = dynamodbResult.status === "fulfilled";
  const s3 = s3Result.status === "fulfilled";
  const status = dynamodb && s3 ? "ok" : "degraded";

  res.status(status === "ok" ? 200 : 503).json({
    status,
    dynamodb: dynamodb ? "connected" : "disconnected",
    s3: s3 ? "connected" : "disconnected",
  });
});

app.get("/health/dynamodb", async (_req, res) => {
  try {
    const result = await rawDynamoClient.send(
      new DescribeTableCommand({
        TableName: TABLES.USERS,
      }),
    );

    res.status(200).json({
      status: "ok",
      database: "connected",
      region: process.env.AWS_REGION || "eu-north-1",
      table: TABLES.USERS,
      tableStatus: result.Table.TableStatus,
    });
  } catch (error) {
    console.error("DynamoDB health check failed:", error);

    res.status(503).json({
      status: "error",
      database: "disconnected",
      error: error.name,
      message: "Unable to access DynamoDB.",
    });
  }
});

app.get("/health/s3", async (_req, res) => {
  try {
    await s3Client.send(
      new HeadBucketCommand({
        Bucket: S3_BUCKET_NAME,
      }),
    );

    res.status(200).json({
      status: "ok",
      storage: "connected",
      region: process.env.AWS_REGION || "eu-north-1",
      bucket: S3_BUCKET_NAME,
    });
  } catch (error) {
    console.error("S3 health check failed:", error);

    res.status(503).json({
      status: "error",
      storage: "disconnected",
      error: error.name,
      message: "Unable to access S3 bucket.",
    });
  }
});

app.post("/auth/register", adaptLambda(registerHandler));
app.post("/auth/login", adaptLambda(loginHandler));
app.get("/auth/me", adaptLambda(meHandler));
app.put("/auth/profile", adaptLambda(updateProfileHandler));
app.put("/auth/password", adaptLambda(changePasswordHandler));
app.post(
  "/auth/forgot-password/request",
  adaptLambda(forgotPasswordRequestHandler),
);
app.post("/auth/forgot-password/reset", adaptLambda(resetPasswordHandler));

app.post("/exams", adaptLambda(createExamHandler));
app.get("/exams", adaptLambda(listExamsHandler));
app.get("/exams/:examId", adaptLambda(getExamHandler));
app.put("/exams/:examId", adaptLambda(updateExamHandler));
app.delete("/exams/:examId", adaptLambda(deleteExamHandler));
app.get("/exams/:examId/analytics", adaptLambda(getAnalyticsHandler));
app.get("/exams/:examId/leaderboard", adaptLambda(getLeaderboardHandler));

app.post("/exams/:examId/questions", adaptLambda(addQuestionHandler));
app.put(
  "/exams/:examId/questions/:questionId",
  adaptLambda(updateQuestionHandler),
);
app.delete(
  "/exams/:examId/questions/:questionId",
  adaptLambda(deleteQuestionHandler),
);
app.post("/exams/:examId/import", adaptLambda(importQuestionsHandler));
app.post("/uploads/presign", adaptLambda(getUploadUrlHandler));
app.post("/uploads/direct", adaptLambda(uploadDirectHandler));

app.post("/exams/:examId/start", adaptLambda(startAttemptHandler));
app.put("/attempts/:attemptId/save", adaptLambda(saveProgressHandler));
app.post("/attempts/:attemptId/submit", adaptLambda(submitExamHandler));
app.get("/results", adaptLambda(getResultsHandler));
app.get("/results/:attemptId", adaptLambda(getResultDetailHandler));
app.get("/audit-logs", adaptLambda(listAuditLogsHandler));

app.get("/admin/overview", adaptLambda(adminOverviewHandler));
app.get("/admin/users", adaptLambda(adminListUsersHandler));
app.post("/admin/users", adaptLambda(adminCreateUserHandler));
app.put("/admin/users/:userId", adaptLambda(adminUpdateUserHandler));
app.delete("/admin/users/:userId", adaptLambda(adminDeleteUserHandler));
app.get("/instructor/students", adaptLambda(instructorListStudentsHandler));
app.put(
  "/instructor/students/:userId",
  adaptLambda(instructorUpdateStudentHandler),
);

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({
      error: "Invalid JSON request body.",
    });
  }

  console.error("Unhandled server error:", error);
  return res.status(500).json({
    error: "Internal server error.",
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Online Exam Backend (Lambda local runner) listening on http://localhost:${PORT}`,
  );
});
