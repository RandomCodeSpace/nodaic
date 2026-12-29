/** One short text for each Mermaid diagram that the library knows. */
export const samples: Record<string, string> = {
  agentflow: `agentflow-beta TB
  global
    notes["Shared notes"]@{ shape: refdoc }
  end
  flow writer["Writer"]
    draft["Write a draft"]@{ shape: task }
    draft -.- notes
  end`,
  architecture: `architecture-beta
  group api(cloud)[API]
  service db(database)[Database] in api
  service server(server)[Server] in api
  service disk(disk)[Backup]
  db:L -- R:server
  disk:T -- B:db`,
  block: `block-beta
  columns 3
  a["Web"] b["API"] c[("Store")]
  a --> b
  b --> c`,
  c4: `C4Context
  title Runs
  Person(user, "User", "Starts a run")
  System(app, "Nodaic", "Shows the run")
  System_Ext(mail, "Mail", "Sends a message")
  Rel(user, app, "Uses")
  Rel(app, mail, "Sends")`,
  class: `classDiagram
  class Run {
    +String id
    +Date begin
    +start() void
  }
  class Step
  Run <|-- Job
  Run "1" o-- "*" Step : has
  note for Run "One start of the tests"`,
  cynefin: `cynefin-beta
  title Work
  complex
    "New market"
  complicated
    "New rule"
  clear
    "Price list"
  chaotic
    "Outage"
  complex --> complicated : "Pattern found"`,
  er: `erDiagram
  USER ||--o{ RUN : starts
  RUN ||--|{ STEP : has
  RUN {
    string id PK
    date begin
    string user_id FK
  }`,
  eventmodeling: `eventmodeling

tf 01 ui CartUI
tf 02 cmd AddItem [[Item]]
tf 03 evt ItemAdded [[Item]]

data Item {
  name: string
}`,
  flowchart: `flowchart LR
  A[Read files] --> B{Correct?}
  B -->|yes| C[(Store)]
  B -->|no| D[Report]
  C --> E([Release])
  D --> E`,
  gantt: `gantt
  title Release
  dateFormat YYYY-MM-DD
  section Build
  Compile :done, a, 2026-01-01, 3d
  Test :active, b, after a, 2d
  section Ship
  Check :c, after b, 1d
  Release :crit, d, after c, 1d
  Party :milestone, after d, 0d`,
  gitGraph: `gitGraph
  commit id: "Start"
  branch feat
  commit
  commit tag: "beta"
  checkout main
  commit
  merge feat
  branch fix
  commit`,
  info: `info`,
  ishikawa: `ishikawa
    Slow tests
    Computer
        Old disk
    Tests
        Too many waits
        No parallel runs
    Data
        Large files`,
  journey: `journey
  title Sign up
  section Start
    Open the page: 5: User
    Fill in the form: 3: User, Helper
  section End
    Read the mail: 2: User`,
  kanban: `kanban
  todo[To do]
    a[Write the page]
    b[Check the links]@{ priority: 'High' }
  done[Done]
    c[Draw the icon]`,
  mindmap: `mindmap
  root((Nodaic))
    Looks
      Paper
      Transit
    Packages
      Table
      Chat
    Tests
      Browsers`,
  packet: `packet-beta
  0-15: "Source port"
  16-31: "Target port"
  32-63: "Sequence number"`,
  pie: `pie showData
  title Runs
  "Passed" : 60
  "Failed" : 14
  "Stopped" : 10
  "Waits" : 8
  "Runs" : 8`,
  quadrantChart: `quadrantChart
  title Work
  x-axis Small --> Large
  y-axis Low --> High
  quadrant-1 Plan
  quadrant-2 Do now
  quadrant-3 Leave
  quadrant-4 Ask
  Icon: [0.3, 0.7]
  Table: [0.7, 0.8]`,
  radar: `radar-beta
  title Looks
  axis a["Speed"], b["Size"], c["Access"], d["Text"]
  curve paper["Paper"]{4, 3, 5, 4}
  curve transit["Transit"]{4, 3, 5, 5}
  max 5`,
  railroad: `railroad-ebnf-beta
title "Number"

sign = "+" | "-" ;
number = sign? digit+ ;`,
  requirement: `requirementDiagram
  requirement speed {
    id: 1
    text: Starts fast.
    risk: high
    verifymethod: test
  }
  element graph {
    type: component
  }
  graph - satisfies -> speed`,
  sankey: `sankey-beta

Runs,Passed,60
Runs,Failed,14
Failed,Repeated,10
Failed,Stopped,4`,
  sequence: `sequenceDiagram
  autonumber
  actor U as User
  participant S as Server
  participant D as Store
  U->>+S: Start run 1482
  S->>D: Save
  D-->>S: Saved
  Note over S,D: Two seconds
  alt it works
    S-->>U: Run started
  else it fails
    S--xU: Try again
  end
  deactivate S`,
  state: `stateDiagram-v2
  direction LR
  [*] --> Queued
  Queued --> Running: start
  state Running {
    [*] --> Tests
    Tests --> Pack
  }
  Running --> Passed
  Running --> Failed
  Failed --> Queued: try again
  Passed --> [*]
  note right of Failed: One fault is enough`,
  swimlane: `swimlane-beta LR
  subgraph Customer
    ask[Ask]
    read[Read the answer]
  end
  subgraph Support
    find[Find the fault]
    answer[Answer]
  end
  ask --> find --> answer --> read`,
  timeline: `timeline
  title History
  section First year
    2024 : Start
    2025 : First look : Icon
  section Now
    2026 : Release`,
  treeView: `treeView-beta
├── packages/
│   ├── ui/
│   │   └── button.tsx
│   └── graph/
└── README.md`,
  treemap: `treemap
"Packages"
    "ui": 40
    "graph": 25
"Site"
    "Pages": 20
    "Examples": 15`,
  usecase: `usecase-beta
actor User("User")
actor Admin("Admin")
User --> Start
Admin --> Start
Admin --> Delete`,
  venn: `venn-beta
  set A["Design"]
  set B["Code"]
  union A,B["System"]`,
  wardley: `wardley-beta
title Parts
component User [0.95, 0.60]
component Page [0.70, 0.60]
component Server [0.30, 0.80]
User -> Page
Page -> Server`,
  xychart: `xychart-beta
  title "Time of a run"
  x-axis [Mon, Tue, Wed, Thu]
  y-axis "Minutes" 0 --> 10
  bar [5, 6, 4, 3]
  line [5, 6, 4, 3]`,
};
