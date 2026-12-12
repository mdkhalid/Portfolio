require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Profile = require('./models/Profile');
const Skill = require('./models/Skill');
const Experience = require('./models/Experience');
const Education = require('./models/Education');
const Certification = require('./models/Certification');
const Project = require('./models/Project');
const Article = require('./models/Article');
const Admin = require('./models/Admin');

const seed = async () => {
  // This script is destructive: it deletes every document in the main
  // collections and resets the admin account to the seed default password.
  // Refuse to run against production unless explicitly overridden, so a
  // stray `npm run seed` on the deployed host can never wipe prod data.
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== 'true') {
    console.error(
      '[seed] Refusing to run in production (NODE_ENV=production): seed.js deletes all documents ' +
      "and resets the admin password to the seed default. Set ALLOW_PROD_SEED=true only if you really intend this."
    );
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Clear existing data
  await Promise.all([
    Profile.deleteMany({}), Skill.deleteMany({}),
    Experience.deleteMany({}), Education.deleteMany({}),
    Certification.deleteMany({}), Project.deleteMany({}),
    Article.deleteMany({}), Admin.deleteMany({}),
  ]);

  // Profile — defaults match Mohammad Khalid's resume (10 Dec 2026 DOCX in
  // uploads/) and server/models/Profile.js; override with SEED_* env vars.
  await Profile.create({
    name: process.env.SEED_NAME || 'Mohammad Khalid',
    email: process.env.SEED_EMAIL || 'khalid_bib@yahoo.com',
    phone: process.env.SEED_PHONE || '+91 9811291878',
    location: process.env.SEED_LOCATION || 'Delhi, India',
    title: process.env.SEED_TITLE || 'Senior Solution Architect & Full Stack Developer | AI/LLM Engineering | .NET Core, Angular, React & Node.js',
    summary: process.env.SEED_SUMMARY || [
      'Senior Solution Architect and Full Stack Developer with 18+ years of experience designing and building scalable, secure, enterprise-grade platforms across logistics, e-commerce, LMS, and document-management domains. Currently focused on AI-powered product engineering: building LLM-integrated applications with OpenAI, Gemini, and Groq, including AI match scoring, an ATS resume-analysis engine, and real-time AI chat assistants, using LangChain, LangGraph, and RAG patterns.',
      'Strong across the full stack and architecture: target architecture, API and integration strategy, microservices/SOA, event-driven patterns, RESTful/GraphQL APIs, SQL Server/Oracle/PostgreSQL data layers, real-time features with SignalR, and responsive TypeScript front ends with .NET Core, Angular, React, Node.js, and Python. Experienced with CI/CD, Docker, Kubernetes, and cloud deployment on AWS and Azure.',
      'Proven record owning technical direction for an 8-developer team on a $500,000 program, with results including a 30% operational-efficiency gain, a 25% database-performance improvement, a 15% cut in equipment downtime, a 40% rise in course completion, a 20% lift in user satisfaction, and a 95% reduction in security risk exposure. Currently freelancing in solution architecture and AI-driven full-stack product builds while evaluating full-time opportunities. Open to remote and on-site roles across India and internationally.',
    ].join('\n\n'),
    experienceYears: Number(process.env.SEED_EXPERIENCE_YEARS) || 18,
    linkedIn: process.env.SEED_LINKEDIN || 'https://www.linkedin.com/in/mohammad-khalid-88b05136/',
    github: process.env.SEED_GITHUB || 'https://github.com/mdkhalid',
    avatar: '/uploads/avatar-1796906219431-2bc29ba4ff848dd1.jpg',
  });

  // Skills — resume TECHNICAL COMPETENCIES (levels carried from admin ratings)
  await Skill.insertMany([
    { category: 'AI & LLM Engineering', items: [
      { name: 'OpenAI API', level: 80 }, { name: 'Gemini API', level: 75 },
      { name: 'Groq', level: 85 }, { name: 'LangChain', level: 90 },
      { name: 'LangGraph', level: 90 }, { name: 'RAG', level: 90 },
      { name: 'Prompt Engineering', level: 85 }, { name: 'LLM-based Scoring & Matching', level: 85 },
      { name: 'AI Resume/ATS Analysis', level: 85 }, { name: 'Conversational AI Assistants', level: 85 },
      { name: 'LLM Integration in Production Apps', level: 85 },
    ], order: 1 },
    { category: 'Architecture & Design', items: [
      { name: 'Microservices', level: 85 }, { name: 'SOA', level: 85 },
      { name: 'Event-Driven Architecture', level: 85 }, { name: 'System Design', level: 85 },
      { name: 'API & Integration Design', level: 85 }, { name: 'Scalability & Performance', level: 85 },
      { name: 'Security (RBAC, JWT)', level: 85 },
    ], order: 2 },
    { category: 'Frontend', items: [
      { name: 'Angular', level: 90 }, { name: 'React', level: 85 },
      { name: 'TypeScript', level: 90 }, { name: 'JavaScript', level: 90 },
      { name: 'RxJS', level: 85 }, { name: 'Chart.js', level: 85 },
    ], order: 3 },
    { category: 'Backend & APIs', items: [
      { name: 'C#', level: 95 }, { name: '.NET Core', level: 95 },
      { name: 'Entity Framework Core', level: 85 }, { name: 'Node.js', level: 85 },
      { name: 'Express', level: 85 }, { name: 'Python', level: 90 },
      { name: 'REST API', level: 85 }, { name: 'GraphQL', level: 70 },
      { name: 'SignalR', level: 85 }, { name: 'Socket.io', level: 85 },
      { name: 'JWT', level: 85 },
    ], order: 4 },
    { category: 'Databases', items: [
      { name: 'SQL Server', level: 90 }, { name: 'Oracle (PL/SQL)', level: 85 },
      { name: 'PostgreSQL', level: 85 }, { name: 'MySQL', level: 85 },
      { name: 'MongoDB', level: 80 }, { name: 'Redis', level: 85 },
      { name: 'VectorDB', level: 80 }, { name: 'ChromaDB', level: 85 },
    ], order: 5 },
    { category: 'Cloud & DevOps', items: [
      { name: 'AWS', level: 80 }, { name: 'Azure', level: 85 },
      { name: 'Docker', level: 80 }, { name: 'Kubernetes', level: 85 },
      { name: 'CI/CD', level: 85 }, { name: 'DevOps', level: 85 },
      { name: 'Azure Service Bus / Event Grid / Event Hubs', level: 85 },
    ], order: 6 },
    { category: 'Leadership & Practices', items: [
      { name: 'Team Leadership', level: 85 }, { name: 'Agile', level: 85 },
      { name: 'Technical Mentoring', level: 85 }, { name: 'Stakeholder Coordination', level: 85 },
      { name: 'Problem-Solving', level: 85 },
    ], order: 7 },
  ]);

  // Experience — resume PROFESSIONAL EXPERIENCE (most recent first)
  await Experience.insertMany([
    {
      company: 'Independent Consulting (Remote)',
      role: 'Freelance Solution Architect & AI Full Stack Developer',
      location: 'Delhi, India',
      startDate: 'Dec 2025',
      endDate: 'Present',
      current: true,
      bullets: [
        'Provide independent solution-architecture consulting and full-stack delivery, defining target architecture, API contracts, and technology choices across .NET Core, Angular, React, and Node.js builds.',
        'Architect and build AI-powered products end to end, integrating LLMs (OpenAI, Groq, Gemini) into production workflows for intelligent matching, document analysis, and conversational assistance.',
        'Designed an LLM-based job-matching engine that scores candidate\u2013job fit and drives automated applications through a Redis-backed queue across Naukri, Indeed, Wellfound, and Monster.',
        'Built an AI ATS resume-analysis service that takes a resume PDF and a job description and returns a match score and keyword gaps, plus a real-time AI chat assistant over Socket.io.',
        'Apply prompt engineering and structured LLM outputs, and use LangChain, LangGraph, and RAG patterns to design reliable, context-aware AI features.',
        'Architected two production-grade platforms (see Selected Projects): a .NET 10 / Angular 21 e-commerce platform and an AI-driven MERN automation platform with JWT/CSRF security and AES-256-GCM encrypted credential storage.',
        'Own the full delivery cycle, including backend APIs, front-end UI, database design, authentication, and security, while scoping and sourcing new client engagements.',
        'Evaluate and adopt current stacks (.NET 10, Angular 21, LLM-based tooling) to keep architectures modern.',
      ],
      order: 1,
    },
    {
      company: 'TrucksUp (Startup)',
      role: 'Senior Solution Architect | IT Head (Contract Engagement)',
      location: 'Delhi, India',
      startDate: 'Oct 2025',
      endDate: 'Dec 2025',
      bullets: [
        'Hands-on technology lead on a short-term leadership contract, driving technology strategy and process design and establishing a structured, efficient delivery workflow across development and operations.',
        'Owned and led development of the IOCL Card Application on .NET Core from concept to production, including payment-gateway integration, coordinating technology, development, and implementation teams.',
      ],
      order: 2,
    },
    {
      company: 'LanceSoft Inc. (Remote)',
      role: 'Senior Solution Architect | Full Stack Developer',
      location: 'Delhi, India',
      startDate: 'Jun 2022',
      endDate: 'Jul 2025',
      bullets: [
        'Architected and built core modules of an enterprise logistics management platform on .NET Core and Angular 20, unifying Linehaul, ECD, and Asset Management and improving operational efficiency by 30%.',
        'Directed an 8-developer team against a $500,000 delivery budget, applying microservices/SOA principles for a scalable, maintainable system design.',
        'Designed the Oracle data-access strategy using PL/SQL tuning and SYS_REFCURSOR-based .NET Core data access, improving database performance by 25%.',
        'Architected and developed real-time dispatch, route-tracking, and equipment-monitoring features with SignalR, cutting equipment downtime by 15%.',
        'Led the UI modernization from legacy jQuery to Angular 20, TypeScript, and RxJS, lifting user satisfaction by 20%.',
        'Delivered a MERN-based module using React, Node.js, and RESTful services for high-performance user interactions.',
      ],
      order: 3,
    },
    {
      company: 'Infinity Quest (Remote)',
      role: 'Senior Consultant | Full Stack Developer',
      location: 'Delhi, India',
      startDate: 'Jun 2021',
      endDate: 'May 2022',
      bullets: [
        'Architected and built a role-based Learning Management System on .NET Core 5 and Angular 11, raising course completion rates by 40%.',
        'Designed and engineered modular RESTful APIs and a Role-Based Access Control (RBAC) model, improving backend communication efficiency by 35%.',
        'Defined the security approach (secure authentication, session management, input validation), cutting risk exposure by 95% and enabling compliance tracking at 99% accuracy.',
      ],
      order: 4,
    },
    {
      company: 'AgreeYa Solutions',
      role: 'Senior Software Engineer',
      location: 'Noida, India',
      startDate: 'Nov 2015',
      endDate: 'May 2021',
      bullets: [
        'Designed and built an Extended Warranty Claim System on .NET Core, Angular 8, and SQL Server, handling 10,000+ claims annually and reducing errors by 15%.',
        'Delivered SharePoint Online, Power Apps, and Power Automate document-management solutions, cutting processing time by 50%.',
        'Designed the SharePoint 2013 and Collibra integration over REST APIs, improving cross-platform data accessibility by 30%.',
      ],
      order: 5,
    },
    {
      company: 'Plasma Softech',
      role: 'Software Engineer',
      location: '',
      startDate: 'Nov 2013',
      endDate: 'Nov 2015',
      bullets: [
        'Developed and maintained business software applications, contributing across the software development lifecycle (requirements, coding, testing, and deployment).',
      ],
      order: 6,
    },
    {
      company: 'Izon Technosoft',
      role: 'Software Engineer',
      location: '',
      startDate: 'Jun 2007',
      endDate: 'Oct 2013',
      bullets: [
        'Developed and maintained software applications, providing ongoing enhancements, debugging, and application support for client systems.',
      ],
      order: 7,
    },
  ]);

  // Education — resume EDUCATION (both degrees: Calorx Teacher's University)
  await Education.insertMany([
    {
      degree: 'Master of Computer Applications (MCA)',
      field: 'Computer Applications',
      institution: "Calorx Teacher's University",
      location: 'Ahmedabad, India',
      startDate: '2013',
      endDate: '2015',
      order: 1,
    },
    {
      degree: 'Bachelor of Computer Applications (BCA)',
      field: 'Computer Applications',
      institution: "Calorx Teacher's University",
      location: 'Ahmedabad, India',
      startDate: '2010',
      endDate: '2013',
      order: 2,
    },
  ]);

  // Certifications — none in the resume, so none seeded (collection is still
  // cleared at the top of this script, matching the live DB state).

  // Projects
  // Article
  await Article.create({
    title: 'Low-Level Design: A Practical Guide for Building Maintainable Systems',
    slug: 'low-level-design-practical-guide',
    excerpt: 'Low-Level Design (LLD) bridges the gap between system requirements and actual code. This guide covers class design, design patterns, SOLID principles, and practical examples for building maintainable, scalable software.',
    content: `# Low-Level Design: A Practical Guide for Building Maintainable Systems

Low-Level Design (LLD) is the phase of software development where high-level architectural decisions are translated into detailed component specifications, class hierarchies, interfaces, and data structures. While High-Level Design (HLD) answers *what* systems to build, LLD answers *how* to build them at the code level.

\`\`\`mermaid
flowchart LR
    A[Requirements] --> B[High-Level Design]
    B --> C[Low-Level Design]
    C --> D[Implementation]
    D --> E[Testing]
    E --> F[Deployment]
    
    B -.->|"What to build?"| B1((System Architecture))
    C -.->|"How to build?"| C1((Class Design))
    C -.-> C2((Patterns))
    C -.-> C3((Interfaces))
\`\`\`

## Why LLD Matters

A well-crafted LLD brings several benefits:

- **Maintainability** — Clear class boundaries and responsibilities make code easier to modify
- **Testability** — Loosely coupled components can be tested in isolation
- **Scalability** — Proper abstractions allow adding features without rewriting existing code
- **Team Productivity** — Multiple developers can work on well-defined components simultaneously

## Core Principles

### SOLID Principles

The SOLID principles are the foundation of good LLD:

\`\`\`mermaid
mindmap
  root((SOLID))
    SRP
      Single Responsibility
      One reason to change
    OCP
      Open for extension
      Closed for modification
    LSP
      Substitutable types
      No broken contracts
    ISP
      Focused interfaces
      No unused dependencies
    DIP
      Depend on abstractions
      Not on concretions
\`\`\`

**Single Responsibility Principle (SRP):** A class should have only one reason to change. For example, separate order processing, email notification, and payment logic into distinct classes rather than a monolithic \`OrderService\`.

**Open/Closed Principle (OCP):** Classes should be open for extension but closed for modification. Use inheritance or composition to add behavior rather than modifying existing code.

**Liskov Substitution Principle (LSP):** Derived classes must be substitutable for their base classes without altering program correctness.

**Interface Segregation Principle (ISP):** Clients should not be forced to depend on interfaces they do not use. Prefer smaller, focused interfaces over large, general-purpose ones.

**Dependency Inversion Principle (DIP):** High-level modules should not depend on low-level modules. Both should depend on abstractions.

### Design Patterns

Some essential patterns for everyday LLD:

| Pattern | Use Case | Example |
|---|---|---|
| **Factory Method** | Object creation delegated to subclasses | \`DatabaseFactory.Create("SqlServer")\` |
| **Strategy** | Interchangeable algorithms | Payment processing, fee calculation |
| **Observer** | One-to-many notifications | Event handling, pub/sub |
| **Repository** | Abstract data access | \`IOrderRepository\` |
| **Decorator** | Add behavior dynamically | Logging, caching middleware |

\`\`\`mermaid
flowchart TB
    subgraph Creational
        F[Factory Method]
        S[Singleton]
    end
    subgraph Structural
        A[Adapter]
        D[Decorator]
        P[Facade]
    end
    subgraph Behavioral
        ST[Strategy]
        O[Observer]
        C[Command]
    end
    
    F -->|"Hides creation logic"| P1((Product))
    ST -->|"Interchangeable"| P2((Algorithm))
    D -->|"Wraps objects"| P3((Enhanced Behavior))
\`\`\`

## Practical Example: Parking Lot System

Let's design a parking lot system as a common LLD exercise.

\`\`\`mermaid
classDiagram
    class Vehicle {
        +String LicensePlate
        +VehicleType Type
    }
    class ParkingSpot {
        +String Id
        +SpotType Type
        +int Floor
        -bool IsOccupied
        -Vehicle ParkedVehicle
        +CanPark(Vehicle) bool
        +Park(Vehicle) void
        +Unpark() Vehicle
    }
    class ParkingFloor {
        +int FloorNumber
        +List~ParkingSpot~ Spots
        +AvailableSpots(SpotType) int
    }
    class ParkingLot {
        -List~ParkingFloor~ Floors
        -ParkingFeeStrategy FeeStrategy
        +FindSpot(Vehicle) ParkingSpot
        +ParkVehicle(Vehicle) ParkingTicket
        +UnparkVehicle(ParkingTicket) double
    }
    class ParkingFeeStrategy {
        <<interface>>
        +CalculateFee(TimeSpan) double
    }
    class MallParkingFee {
        +CalculateFee(TimeSpan) double
    }
    class AirportParkingFee {
        +CalculateFee(TimeSpan) double
    }
    class ParkingTicket {
        +Vehicle Vehicle
        +ParkingSpot Spot
        +DateTime EntryTime
    }
    
    ParkingLot --> ParkingFloor : contains
    ParkingLot --> ParkingFeeStrategy : uses
    ParkingFloor --> ParkingSpot : contains
    ParkingSpot --> Vehicle : parks
    ParkingFeeStrategy <|-- MallParkingFee
    ParkingFeeStrategy <|-- AirportParkingFee
    ParkingTicket --> Vehicle
    ParkingTicket --> ParkingSpot
\`\`\`

### Requirements

1. The parking lot has multiple floors, each with multiple spots
2. Spots can be of different types: Compact, Large, Handicapped, Electric
3. Vehicles can be parked and unparked
4. Track availability per floor and spot type
5. Calculate parking fees

### Flow of Parking a Vehicle

\`\`\`mermaid
sequenceDiagram
    participant Driver
    participant EntryGate
    participant ParkingLot
    participant ParkingSpot
    
    Driver->>EntryGate: Arrives with Vehicle
    EntryGate->>ParkingLot: FindSpot(vehicle)
    ParkingLot->>ParkingSpot: Check availability
    ParkingSpot-->>ParkingLot: Available
    ParkingLot-->>EntryGate: Spot #42, Floor 1
    
    EntryGate->>Driver: Ticket issued
    Driver->>ParkingSpot: Parks vehicle
    ParkingSpot->>ParkingSpot: IsOccupied = true
    
    Note over Driver,ParkingSpot: Later...
    
    Driver->>EntryGate: Returns to exit
    EntryGate->>ParkingLot: UnparkVehicle(ticket)
    ParkingLot->>ParkingFeeStrategy: CalculateFee(duration)
    ParkingFeeStrategy-->>ParkingLot: $15.00
    ParkingLot->>ParkingSpot: Unpark()
    ParkingSpot-->>ParkingLot: Vehicle returned
    ParkingLot-->>EntryGate: Fee: $15.00
    Driver->>EntryGate: Pays fee
    EntryGate->>Driver: Gate opens
\`\`\`

### Class Design

\`\`\`csharp
public enum VehicleType { Motorcycle, Car, Bus, Electric }
public enum SpotType { Compact, Large, Handicapped, Electric }

public class Vehicle {
    public string LicensePlate { get; set; }
    public VehicleType Type { get; set; }
}

public class ParkingSpot {
    public string Id { get; set; }
    public SpotType Type { get; set; }
    public int Floor { get; set; }
    public bool IsOccupied { get; private set; }
    public Vehicle? ParkedVehicle { get; private set; }

    public bool CanPark(Vehicle vehicle) {
        if (IsOccupied) return false;
        return Type switch {
            SpotType.Compact => vehicle.Type == VehicleType.Motorcycle || vehicle.Type == VehicleType.Car,
            SpotType.Large => true,
            SpotType.Handicapped => vehicle.Type == VehicleType.Car,
            SpotType.Electric => vehicle.Type == VehicleType.Electric || vehicle.Type == VehicleType.Car,
            _ => false
        };
    }

    public void Park(Vehicle vehicle) {
        if (!CanPark(vehicle)) throw new InvalidOperationException("Cannot park here");
        ParkedVehicle = vehicle;
        IsOccupied = true;
    }

    public Vehicle Unpark() {
        var v = ParkedVehicle;
        ParkedVehicle = null;
        IsOccupied = false;
        return v!;
    }
}

public class ParkingFloor {
    public int FloorNumber { get; set; }
    public List<ParkingSpot> Spots { get; set; } = new();
    public int AvailableSpots(SpotType? type = null) =>
        Spots.Count(s => !s.IsOccupied && (type == null || s.Type == type));
}

public class ParkingLot {
    private List<ParkingFloor> _floors = new();
    private ParkingFeeStrategy _feeStrategy;

    public ParkingLot(ParkingFeeStrategy feeStrategy) {
        _feeStrategy = feeStrategy;
    }

    public ParkingSpot? FindSpot(Vehicle vehicle) {
        return _floors.SelectMany(f => f.Spots)
            .FirstOrDefault(s => s.CanPark(vehicle));
    }

    public ParkingTicket ParkVehicle(Vehicle vehicle) {
        var spot = FindSpot(vehicle) ?? throw new Exception("No spot available");
        spot.Park(vehicle);
        return new ParkingTicket(vehicle, spot, DateTime.UtcNow);
    }

    public double UnparkVehicle(ParkingTicket ticket) {
        ticket.Spot.Unpark();
        var duration = DateTime.UtcNow - ticket.EntryTime;
        return _feeStrategy.CalculateFee(duration);
    }
}
\`\`\`

### Fee Calculation (Strategy Pattern)

\`\`\`mermaid
flowchart TD
    subgraph "Strategy Pattern"
        direction TB
        C[Client] --> I[<<interface>> ParkingFeeStrategy]
        I -->|CalculateFee| M[MallParkingFee]
        I -->|CalculateFee| A[AirportParkingFee]
        I -->|CalculateFee| S[StreetParkingFee]
    end
    
    M -->|"$10/hr first hour"| R1((Hourly Rate))
    A -->|"$100/day"| R2((Daily Rate))
    S -->|"$2/hr flat"| R3((Flat Rate))
\`\`\`

\`\`\`csharp
public interface ParkingFeeStrategy {
    double CalculateFee(TimeSpan duration);
}

public class MallParkingFee : ParkingFeeStrategy {
    public double CalculateFee(TimeSpan duration) {
        var hours = Math.Ceiling(duration.TotalHours);
        if (hours <= 1) return 10;
        if (hours <= 4) return 20;
        return 40;
    }
}

public class AirportParkingFee : ParkingFeeStrategy {
    public double CalculateFee(TimeSpan duration) {
        var days = Math.Ceiling(duration.TotalDays);
        return days * 100;
    }
}
\`\`\`

## Common Mistakes to Avoid

\`\`\`mermaid
flowchart LR
    M1[Over-engineering] -->|"YAGNI principle"| S1[Simple is better]
    M2[God Classes] -->|"Split by SRP"| S2[Focused classes]
    M3[Tight Coupling] -->|"Depend on interfaces"| S3[Loosely coupled]
    M4[No Tests] -->|"Testable design"| S4[Confident refactoring]
    M5[Magic Numbers] -->|"Use constants"| S5[Configurable values]
    
    style M1 fill:#ef444420,stroke:#ef4444
    style M2 fill:#ef444420,stroke:#ef4444
    style M3 fill:#ef444420,stroke:#ef4444
    style M4 fill:#ef444420,stroke:#ef4444
    style M5 fill:#ef444420,stroke:#ef4444
    style S1 fill:#10b98120,stroke:#10b981
    style S2 fill:#10b98120,stroke:#10b981
    style S3 fill:#10b98120,stroke:#10b981
    style S4 fill:#10b98120,stroke:#10b981
    style S5 fill:#10b98120,stroke:#10b981
\`\`\`

1. **Over-engineering** — Don't add abstractions you don't need yet. YAGNI (You Ain't Gonna Need It)
2. **Ignoring edge cases** — Always consider nulls, empty collections, boundary conditions
3. **God classes** — A class with too many responsibilities violates SRP
4. **Missing tests** — LLD creates testable units; writing tests validates your design
5. **Tight coupling** — Prefer composition over inheritance; depend on interfaces

## Conclusion

Low-Level Design is where architecture meets code. By applying SOLID principles, choosing the right design patterns, and thinking carefully about class responsibilities, you create systems that are maintainable, testable, and adaptable to change.

\`\`\`mermaid
flowchart TB
    subgraph "LLD Process"
        direction TB
        R[Requirements] --> C2[Class Identification]
        C2 --> R2[Relationships]
        R2 --> I[Interface Design]
        I --> P[Pattern Selection]
        P --> D2[Detailed Design]
        D2 --> CR[Code Review]
    end
    
    subgraph "Outcome"
        direction TB
        M[Maintainable]
        T[Testable]
        S[Scalable]
    end
    
    CR --> M
    CR --> T
    CR --> S
\`\`\`

Practice with common LLD problems — parking lot, elevator system, vending machine, chess game — and you'll develop an intuition for good design.
`,
    tags: ['Low-Level Design', 'SOLID', 'Design Patterns', 'Architecture', 'C#'],
    published: true,
  });

  // Projects — resume SELECTED PROJECTS (self-initiated), repo links included
  await Project.insertMany([
    {
      name: 'AI Job-Application Automation Platform \u2014 Portfolio',
      startDate: 'May 2026',
      endDate: 'Present',
      current: true,
      githubUrl: 'https://github.com/mdkhalid/Portfolio',
      description: 'Architected and built a MERN job-automation engine that searches Naukri, Indeed, Wellfound, and Monster, scores matches via LLM, and auto-applies through a Redis-backed queue.',
      techStack: ['React', 'Node.js', 'Express', 'MongoDB', 'Redis', 'Socket.io', 'OpenAI/Groq'],
      bullets: [
        'Designed and developed an AI ATS resume-score checker (PDF + job description \u2192 match score, keyword gaps) and a real-time AI chat assistant with Socket.io.',
        'Implemented a security-first design: validated JWT secrets, CSRF protection, rate-limited login, AES-256-GCM credential encryption, and CSP/HSTS hardening.',
      ],
      order: 1,
    },
    {
      name: 'Enterprise E-Commerce Platform \u2014 EcomApp',
      startDate: 'May 2026',
      endDate: 'Present',
      current: true,
      githubUrl: 'https://github.com/mdkhalid/EcomApp',
      description: 'Architected and built a full-stack e-commerce platform on .NET 10 and Angular 21 with 14 REST controllers, a 16-entity data model, and JWT authentication with refresh-token rotation.',
      techStack: ['.NET 10', 'Angular 21', 'SQL Server', 'EF Core', 'JWT', 'SignalR', 'Chart.js'],
      bullets: [
        'Designed and implemented the full commerce lifecycle across 5 modules: catalog with variants/reviews, cart merge, coupons, returns, and order tracking with PDF invoicing.',
        'Built an admin analytics dashboard (Chart.js) surfacing revenue, top products, and low-stock alerts.',
      ],
      order: 2,
    },
  ]);

  // Admin
  const hashed = await bcrypt.hash('admin123', 10);
  await Admin.create({ username: 'admin', password: hashed });

  console.log('Seed complete!');
  console.log('Admin login: admin / admin123');
  process.exit();
};

seed();
