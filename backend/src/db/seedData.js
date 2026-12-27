require('dotenv').config();
const { PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const { docClient, TABLES } = require('../lib/dynamoClient');
const { hashPassword } = require('../lib/auth');

async function findUserByEmail(email) {
  const res = await docClient.send(
    new QueryCommand({
      TableName: TABLES.USERS,
      IndexName: 'EmailIndex',
      KeyConditionExpression: 'email = :email',
      ExpressionAttributeValues: { ':email': email },
    })
  );
  return res.Items && res.Items[0];
}

async function ensureUser({ name, email, password, role, academicLevel = null }) {
  const existing = await findUserByEmail(email);
  if (existing) {
    await docClient.send(
      new PutCommand({
        TableName: TABLES.USERS,
        Item: {
          ...existing,
          name,
          email,
          role,
          academicLevel,
          active: true,
          passwordHash: await hashPassword(password),
          updatedAt: new Date().toISOString(),
        },
      })
    );
    console.log(`Reset seed account: ${email} (password: ${password})`);
    return existing;
  }

  const user = {
    userId: uuidv4(),
    name,
    email,
    role,
    academicLevel,
    active: true,
    passwordHash: await hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLES.USERS,
      Item: user,
    })
  );
  console.log(`Seeded ${role}: ${email} (password: ${password})`);
  return user;
}

async function seedExamWithQuestions(instructor, examSpec, questions) {
  const now = new Date().toISOString();
  await docClient.send(
    new PutCommand({
      TableName: TABLES.EXAMS,
      Item: {
        ...examSpec,
        createdBy: instructor.userId,
        creatorName: instructor.name,
        status: 'published',
        questionCount: questions.length,
        createdAt: now,
      },
    })
  );

  for (const q of questions) {
    await docClient.send(
      new PutCommand({
        TableName: TABLES.QUESTIONS,
        Item: {
          examId: examSpec.examId,
          ...q,
          points: q.points || 1,
          createdAt: now,
        },
      })
    );
  }
}

async function main() {
  const instructor = await ensureUser({
    name: 'Dr. Cloud Instructor',
    email: 'instructor@exam.edu',
    password: 'Password123!',
    role: 'instructor',
  });

  await ensureUser({
    name: 'Alex Student',
    email: 'student@exam.edu',
    password: 'Password123!',
    role: 'student',
    academicLevel: 'grade_9',
  });

  await ensureUser({
    name: 'System Manager / Admin',
    email: 'admin@exam.edu',
    password: 'Password123!',
    role: 'admin',
  });

  const seededExams = [
    {
      exam: {
        examId: 'grade-9-algebra',
        title: 'Grade 9 Algebra & Linear Equations',
        subject: 'Mathematics',
        academicLevel: 'grade_9',
        description: 'Foundational algebra, linear equations, and coordinate geometry for Grade 9.',
        durationMinutes: 15,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'g9-q1',
          prompt: 'Solve for x: 2x + 6 = 14',
          options: ['x = 3', 'x = 4', 'x = 5', 'x = 8'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'g9-q2',
          prompt: 'What is the slope of the line y = 3x - 2?',
          options: ['-2', '2', '3', '1/3'],
          correctOptionIndex: 2,
        },
        {
          questionId: 'g9-q3',
          prompt: 'Simplify: 3(x + 4) - 2x',
          options: ['x + 12', '5x + 12', 'x + 4', '3x + 2'],
          correctOptionIndex: 0,
        },
        {
          questionId: 'g9-q4',
          prompt: 'Which ordered pair is the y-intercept of y = 2x - 5?',
          options: ['(0, -5)', '(5, 0)', '(0, 2)', '(-5, 0)'],
          correctOptionIndex: 0,
        },
        {
          questionId: 'g9-q5',
          prompt: 'If x = 3, what is the value of 4x² - 2x?',
          options: ['30', '24', '18', '36'],
          correctOptionIndex: 0,
        },
      ],
    },
    {
      exam: {
        examId: 'grade-10-biology',
        title: 'Grade 10 Cell Biology',
        subject: 'Biology',
        academicLevel: 'grade_10',
        description: 'Cell organelles, photosynthesis, and cellular respiration for Grade 10.',
        durationMinutes: 15,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'g10-q1',
          prompt: 'Which organelle is known as the powerhouse of the cell?',
          options: ['Nucleus', 'Ribosome', 'Mitochondria', 'Golgi apparatus'],
          correctOptionIndex: 2,
        },
        {
          questionId: 'g10-q2',
          prompt: 'Where does photosynthesis primarily occur in plant cells?',
          options: ['Chloroplasts', 'Ribosomes', 'Mitochondria', 'Cell membrane'],
          correctOptionIndex: 0,
        },
        {
          questionId: 'g10-q3',
          prompt: 'Which structure controls movement of substances into and out of a cell?',
          options: ['Nucleus', 'Cell membrane', 'Cytoplasm', 'Vacuole'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'g10-q4',
          prompt: 'What gas is released as a product of photosynthesis?',
          options: ['Nitrogen', 'Carbon dioxide', 'Oxygen', 'Hydrogen'],
          correctOptionIndex: 2,
        },
      ],
    },
    {
      exam: {
        examId: 'grade-11-physics',
        title: 'Grade 11 Kinematics & Forces',
        subject: 'Physics',
        academicLevel: 'grade_11',
        description: 'Newton laws of motion, velocity, and acceleration for Grade 11.',
        durationMinutes: 20,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'g11-q1',
          prompt: 'According to Newton Second Law, Force equals:',
          options: ['Mass / Acceleration', 'Mass × Acceleration', 'Velocity × Time', 'Mass + Velocity'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'g11-q2',
          prompt: 'A car travels 120 meters in 10 seconds. What is its average speed?',
          options: ['12 m/s', '120 m/s', '10 m/s', '1.2 m/s'],
          correctOptionIndex: 0,
        },
        {
          questionId: 'g11-q3',
          prompt: 'Which quantity measures the rate of change of velocity?',
          options: ['Distance', 'Acceleration', 'Speed', 'Mass'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'g11-q4',
          prompt: 'An object in free fall near Earth is accelerated primarily by:',
          options: ['Friction', 'Air pressure', 'Gravity', 'Magnetism'],
          correctOptionIndex: 2,
        },
      ],
    },
    {
      exam: {
        examId: 'grade-12-chemistry',
        title: 'Grade 12 Chemical Equilibrium',
        subject: 'Chemistry',
        academicLevel: 'grade_12',
        description: 'Acids, bases, pH scale, and equilibrium principles for Grade 12.',
        durationMinutes: 20,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'g12-q1',
          prompt: 'What is the pH of a neutral aqueous solution at 25°C?',
          options: ['0', '5', '7', '14'],
          correctOptionIndex: 2,
        },
        {
          questionId: 'g12-q2',
          prompt: 'In a reversible reaction at equilibrium, which statement is true?',
          options: [
            'Forward and reverse reactions stop',
            'Only the forward reaction continues',
            'Forward and reverse reaction rates are equal',
            'Reactants are completely consumed',
          ],
          correctOptionIndex: 2,
        },
        {
          questionId: 'g12-q3',
          prompt: 'Which pH value represents an acidic solution?',
          options: ['9', '7', '3', '12'],
          correctOptionIndex: 2,
        },
        {
          questionId: 'g12-q4',
          prompt: 'A catalyst affects a reaction by:',
          options: [
            'Increasing activation energy',
            'Changing equilibrium position',
            'Providing an alternative pathway with lower activation energy',
            'Being permanently consumed',
          ],
          correctOptionIndex: 2,
        },
      ],
    },
    {
      exam: {
        examId: 'cloud-computing-101',
        title: 'Cloud Computing Fundamentals',
        subject: 'Computer Science',
        academicLevel: 'university',
        universityYear: 'Year 3',
        department: 'Computer Science',
        course: 'CS301 - Cloud Computing',
        difficulty: 'Intermediate',
        description: 'Covers AWS Lambda, Amazon DynamoDB, Amazon S3, and serverless architecture.',
        durationMinutes: 15,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'q-001',
          prompt: 'Which AWS service provides serverless, event-driven compute without provisioning servers?',
          options: ['Amazon EC2', 'AWS Lambda', 'Amazon EBS', 'Amazon VPC'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'q-002',
          prompt: 'What type of database is Amazon DynamoDB?',
          options: [
            'Relational SQL database',
            'Managed NoSQL key-value and document database',
            'In-memory graph database',
            'Object storage service',
          ],
          correctOptionIndex: 1,
        },
        {
          questionId: 'q-003',
          prompt: 'Why do serverless apps generate Amazon S3 Presigned URLs for file uploads?',
          options: [
            'To let the browser upload directly to S3 securely without passing heavy files through Lambda',
            'To convert S3 buckets into relational tables',
            'To disable HTTPS encryption',
            'To increase Lambda execution duration limits',
          ],
          correctOptionIndex: 0,
        },
        {
          questionId: 'q-004',
          prompt: 'Which DynamoDB concept determines the partition an item is stored in?',
          options: ['Sort key only', 'Partition key', 'Table name only', 'S3 object key'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'q-005',
          prompt: 'What is a typical benefit of Amazon S3 object storage?',
          options: [
            'Automatic relational joins',
            'Durable storage for large numbers of objects',
            'Running application code',
            'Replacing every database',
          ],
          correctOptionIndex: 1,
        },
        {
          questionId: 'q-006',
          prompt: 'Which AWS service would commonly invoke a Lambda function in response to an S3 object upload?',
          options: ['Amazon S3 event notifications', 'Amazon Route 53', 'AWS Organizations', 'Amazon ElastiCache'],
          correctOptionIndex: 0,
        },
      ],
    },
    {
      exam: {
        examId: 'uni-cs101-prog',
        title: 'Programming Fundamentals & Algorithms',
        subject: 'Programming',
        academicLevel: 'university',
        universityYear: 'Year 1',
        department: 'Computer Science',
        course: 'CS101 - Programming Fundamentals',
        difficulty: 'Beginner',
        description: 'Variables, loops, functions, and basic time complexity for Year 1 CS students.',
        durationMinutes: 20,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'cs101-q1',
          prompt: 'What is the time complexity of binary search on a sorted array of n elements?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'cs101-q2',
          prompt: 'Which control structure executes a block repeatedly while a condition remains true?',
          options: ['Function', 'Loop', 'Variable', 'Class'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'cs101-q3',
          prompt: 'What is the purpose of a function parameter?',
          options: [
            'To receive input supplied when the function is called',
            'To permanently store source code',
            'To create an external network',
            'To terminate the operating system',
          ],
          correctOptionIndex: 0,
        },
      ],
    },
    {
      exam: {
        examId: 'uni-se202-db',
        title: 'Database Systems & NoSQL Design',
        subject: 'Databases',
        academicLevel: 'university',
        universityYear: 'Year 2',
        department: 'Software Engineering',
        course: 'SE202 - Database Systems',
        difficulty: 'Intermediate',
        description: 'Relational schemas, indexing, partition keys, and DynamoDB access patterns.',
        durationMinutes: 20,
        passingScore: 50,
      },
      questions: [
        {
          questionId: 'se202-q1',
          prompt: 'In DynamoDB, what uniquely identifies an item when a table has both a Partition Key and a Sort Key?',
          options: ['Only the Sort Key', 'Only a GSI', 'The composite primary key (PK + SK)', 'An S3 bucket key'],
          correctOptionIndex: 2,
        },
        {
          questionId: 'se202-q2',
          prompt: 'What is the primary purpose of a database index?',
          options: [
            'To speed up queries on selected attributes',
            'To encrypt every table',
            'To replace primary keys',
            'To store files',
          ],
          correctOptionIndex: 0,
        },
        {
          questionId: 'se202-q3',
          prompt: 'In a relational database, which operation combines rows based on a related column?',
          options: ['JOIN', 'DROP', 'TRUNCATE', 'BACKUP'],
          correctOptionIndex: 0,
        },
      ],
    },
    {
      exam: {
        examId: 'uni-ba401-pm',
        title: 'Enterprise Cloud Governance & Management',
        subject: 'Management',
        academicLevel: 'university',
        universityYear: 'Year 4',
        department: 'Business Administration',
        course: 'BA401 - IT Project Management',
        difficulty: 'Advanced',
        description: 'Cloud cost optimization, SLA governance, and agile delivery for final-year students.',
        durationMinutes: 25,
        passingScore: 60,
      },
      questions: [
        {
          questionId: 'ba401-q1',
          prompt: 'Which AWS pricing model charges strictly per request and compute duration for Lambda functions?',
          options: ['Reserved Dedicated Host', 'Pay-as-you-go serverless billing', 'Fixed annual hardware lease', 'On-premise licensing'],
          correctOptionIndex: 1,
        },
        {
          questionId: 'ba401-q2',
          prompt: 'What does an SLA commonly define?',
          options: [
            'Guaranteed service levels and responsibilities',
            'Only source-code formatting',
            'Employee home addresses',
            'The programming language syntax',
          ],
          correctOptionIndex: 0,
        },
        {
          questionId: 'ba401-q3',
          prompt: 'Which practice helps control cloud costs?',
          options: [
            'Ignoring usage reports',
            'Provisioning resources without monitoring',
            'Setting budgets and reviewing utilization',
            'Deleting all logging',
          ],
          correctOptionIndex: 2,
        },
      ],
    },
  ];

  for (const item of seededExams) {
    await seedExamWithQuestions(instructor, item.exam, item.questions);
  }

  console.log(`Seeded ${seededExams.length} exams across Grade 9 through University.`);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
