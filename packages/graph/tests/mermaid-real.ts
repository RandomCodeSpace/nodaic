/** Diagrams as an assistant writes them: long texts, line breaks, quotes, comments, colors and settings at the start. */
export const real: Record<string, string> = {
  flowchart: `---
title: Order handling
---
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#ff0000'}}}%%
flowchart TD
    %% The happy path
    A[Customer places order] --> B{"Payment<br/>successful?"}
    B -- Yes --> C["Reserve stock (max. 24 h)"]
    B -- No --> D[/"Send 'payment failed' mail"/]
    C --> E[(Orders DB)]
    C -.->|async| F>Notify warehouse]
    E ==> G((Done ✅))
    subgraph wh [Warehouse – Night shift]
        direction LR
        F --> H[Pick & pack] --> I[[Print label]]
    end
    I --> G
    classDef bad fill:#f8d7da,stroke:#dc3545,color:#721c24;
    classDef good fill:#d4edda,stroke:#28a745
    class D bad
    class G good`,
  sequence: `sequenceDiagram
    autonumber
    actor U as User
    participant FE as Frontend<br/>(React)
    participant API as API Gateway
    participant DB as PostgreSQL
    U->>FE: Click "Save"
    activate FE
    FE->>+API: POST /orders {id: 42, qty: 3}
    Note right of API: Validates the token;<br/>checks the rate limit
    alt token is valid
        API->>+DB: INSERT INTO orders …
        DB-->>-API: 201 row created
        API-->>FE: 200 OK
    else token expired
        API--xFE: 401 Unauthorized
    end
    deactivate API
    loop every 5 s
        FE-)API: GET /orders/42/status
    end
    rect rgb(230, 245, 255)
        FE->>FE: Update the cache
    end
    FE-->>U: Show "Saved!"
    deactivate FE`,
  class: `classDiagram
    direction TB
    class Animal {
        <<abstract>>
        +String name
        #int age
        -List~String~ tags
        +makeSound()* void
        +move(int distance) bool
    }
    class Dog {
        +fetch(Item item) Item
    }
    class Owner
    Animal <|-- Dog : extends
    Animal <|.. Pet
    Owner "1" --> "0..*" Dog : owns
    Dog *-- Leg
    Dog o-- Collar : optional
    note for Dog "Can fetch.<br/>Likes balls."
    style Dog fill:#bbf,stroke:#333`,
  state: `stateDiagram-v2
    [*] --> Idle
    Idle --> Processing : submit
    state Processing {
        [*] --> Validating
        Validating --> Charging : ok
        Charging --> [*]
    }
    state check <<choice>>
    Processing --> check
    check --> Done : success
    check --> Failed : error / timeout
    Failed --> Idle : retry (max 3)
    Done --> [*]
    note right of Failed
        The user sees a message
        and can try again.
    end note
    classDef bad fill:#f00,color:white
    class Failed bad`,
  er: `erDiagram
    CUSTOMER ||--o{ ORDER : places
    CUSTOMER {
        string id PK "uuid"
        string email UK
        string name
    }
    ORDER ||--|{ LINE_ITEM : contains
    ORDER {
        int number PK
        string customer_id FK
        date created_at "set by the server"
    }
    PRODUCT ||--o{ LINE_ITEM : "is ordered in"
    LINE_ITEM {
        int quantity
        decimal price
    }`,
  gantt: `gantt
    title Website relaunch – Q1 2026
    dateFormat  YYYY-MM-DD
    axisFormat  %d %b
    excludes    weekends
    section Design
    Research & interviews    :done,    des1, 2026-01-05, 7d
    Wireframes               :active,  des2, after des1, 5d
    section Development
    Set up repository        :crit, done, dev1, 2026-01-12, 2d
    Build the components     :dev2, after des2, 15d
    Integrate the payment provider (very long name) :crit, dev3, after dev2, 8d
    section Launch
    Go live                  :milestone, m1, after dev3, 0d`,
  pie: `pie showData
    title Time spent per task (hours)
    "Writing code" : 18.5
    "Code review" : 7
    "Meetings" : 9
    "Debugging \\"flaky\\" tests" : 4.5
    "Other" : 1`,
  mindmap: `mindmap
  root((Product launch))
    Marketing
      Social media
        ::icon(fa fa-share)
        Short videos
      Blog posts & newsletter
    Engineering
      Backend
        API v2
      Frontend
    **Legal**
      Privacy policy
      Terms (new)`,
  timeline: `timeline
    title History of the web
    section 1990s
        1991 : First website
        1995 : JavaScript : PHP
    section 2000s and later
        2004 : "Web 2.0" is a word that everybody uses
        2008 : Chrome
        2015 : ES6`,
  gitGraph: `gitGraph LR:
    commit id: "init"
    commit
    branch develop
    checkout develop
    commit id: "feat: login"
    branch feature/payment
    commit type: HIGHLIGHT
    checkout develop
    merge feature/payment tag: "v0.9"
    checkout main
    merge develop tag: "v1.0.0"
    commit type: REVERSE id: "revert"
    cherry-pick id: "feat: login"`,
  quadrantChart: `quadrantChart
    title Reach and engagement of campaigns
    x-axis Low Reach --> High Reach
    y-axis Low Engagement --> High Engagement
    quadrant-1 We should expand
    quadrant-2 Need to promote
    quadrant-3 Re-evaluate
    quadrant-4 May be improved
    Campaign A: [0.3, 0.6]
    Campaign B: [0.45, 0.23] radius: 12, color: #ff3300
    Campaign C: [0.57, 0.69]
    Campaign D: [0.78, 0.34]`,
  xychart: `xychart-beta
    title "Monthly revenue 2025 (in k€)"
    x-axis [jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec]
    y-axis "Revenue (in k€)" 0 --> 110
    bar [50, 60, 75, 82, 95, 105, 110, 102, 92, 85, 70, 60]
    line [45, 58, 70, 80, 90, 100, 108, 100, 90, 80, 72, 65]`,
  sankey: `sankey-beta

%% source,target,value
Solar,Electricity,45.2
Wind,Electricity,60
Gas,Electricity,30
Gas,"Heating, homes",52
Electricity,"Heating, homes",20
Electricity,Industry,70
Electricity,Losses,45.2`,
  block: `block-beta
columns 3
  Frontend blockArrowId6<["calls"]>(right) Backend
  space:2 down<["&nbsp;"]>(down)
  Disk left<["&nbsp;"]>(left) Database[("Database")]

  classDef front fill:#696,stroke:#333;
  classDef back fill:#969,stroke:#333;
  class Frontend front
  class Backend,Database back`,
  packet: `packet-beta
title UDP Packet
0-15: "Source Port"
16-31: "Destination Port"
32-47: "Length"
48-63: "Checksum"
64-95: "Data (variable length)"`,
  kanban: `---
config:
  kanban:
    ticketBaseUrl: 'https://example.com/browse/#TICKET#'
---
kanban
  Todo
    [Create the documentation]
    docs[Write a blog post about the new diagram]
  id7[In progress]
    id6[Create a renderer so that it works in all cases. We also add some extra text here for testing.]
  id11[Done]
    id5[define getData]
    id2[Title of diagram is more than 100 chars when the user duplicates it]@{ ticket: MC-2036, priority: 'Very High'}
    id3[Update DB function]@{ ticket: MC-2037, assigned: knsv, priority: 'High' }`,
  architecture: `architecture-beta
    group cloud(cloud)[Production cloud]
    group private(server)[Private network] in cloud

    service gateway(internet)[Gateway]
    service web(server)[Web server] in cloud
    service db(database)[Database] in private
    service disk1(disk)[Storage] in private
    service cache(disk)[Cache] in cloud

    gateway:R --> L:web
    web:R --> L:db
    db:B -- T:disk1
    web:B --> T:cache`,
  radar: `---
title: "Grades"
---
radar-beta
  axis m["Math"], s["Science"], e["English"]
  axis h["History"], g["Geography"], a["Art"]
  curve a["Alice"]{85, 90, 80, 70, 75, 90}
  curve b["Bob"]{70, 75, 85, 80, 90, 85}

  max 100
  min 0`,
  journey: `journey
    title My working day
    section Go to work
      Make tea: 5: Me
      Go upstairs: 3: Me
      Do work: 1: Me, Cat
    section Go home
      Go downstairs: 5: Me
      Sit down: 5: Me`,
  requirement: `requirementDiagram

    requirement test_req {
    id: 1
    text: the system answers in 200 ms.
    risk: high
    verifymethod: test
    }

    functionalRequirement login {
    id: 1.1
    text: a user can sign in with a password.
    risk: low
    verifymethod: inspection
    }

    element test_entity {
    type: simulation
    docref: reqs/test_entity
    }

    test_entity - satisfies -> login
    test_req - contains -> login`,
  c4: `C4Context
    title System Context diagram for Internet Banking System
    Enterprise_Boundary(b0, "BankBoundary0") {
      Person(customerA, "Banking Customer A", "A customer of the bank, with personal bank accounts.")
      Person_Ext(customerC, "Banking Customer C")
      System(SystemAA, "Internet Banking System", "Allows customers to view information about their bank accounts, and make payments.")
      Enterprise_Boundary(b1, "BankBoundary") {
        SystemDb_Ext(SystemE, "Mainframe Banking System", "Stores all of the core banking information.")
        System_Ext(SystemC, "E-mail system", "The internal Microsoft Exchange e-mail system.")
      }
    }
    BiRel(customerA, SystemAA, "Uses")
    BiRel(SystemAA, SystemE, "Uses")
    Rel(SystemAA, SystemC, "Sends e-mails", "SMTP")
    Rel(SystemC, customerA, "Sends e-mails to")`,
  treemap: `treemap-beta
"Operations"
    "Salaries": 700000
    "Equipment": 200000
    "Supplies": 100000
"Marketing"
    "Advertising": 400000
    "Events": 100000
"Research"
    "New products":::hot
        "Project A": 150000
        "Project B": 90000
classDef hot fill:#f96,stroke:#333`,
};
