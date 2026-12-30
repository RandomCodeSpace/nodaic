---
title: Kinds of diagrams
description: One example of each kind of Mermaid diagram, and what is different from the official pictures.
order: 7
---

Each picture on this page comes from the text in the same place of the source. The
[Mermaid documentation](https://mermaid.js.org/intro/syntax-reference.html) has all words of each kind.

Kinds with `-beta` in the first line can change in a later version of Mermaid.

## Steps and their order

### Flowchart

It shows the steps of a process, with choices. The first line is `flowchart LR`.

```mermaid
flowchart LR
  A[Read files] --> B{Correct?}
  B -->|yes| C[(Store)]
  B -->|no| D[Report]
  C --> E([Release])
  D --> E
```

### Swimlanes

It shows the steps of a process, and who does each of them. The first line is `swimlane-beta LR`.

```mermaid
swimlane-beta LR
  subgraph Customer
    ask[Ask]
    read[Read the answer]
  end
  subgraph Support
    find[Find the fault]
    answer[Answer]
  end
  ask --> find --> answer --> read
```

### Sequence diagram

It shows the messages between persons and systems. The first line is `sequenceDiagram`.

```mermaid
sequenceDiagram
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
  deactivate S
```

### State diagram

It shows the states of one thing, and what changes them. The first line is `stateDiagram-v2`.

```mermaid
stateDiagram-v2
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
  note right of Failed: One fault is enough
```

### Journey

It shows how a person feels in each step. The first line is `journey`.

```mermaid
journey
  title Sign up
  section Start
    Open the page: 5: User
    Fill in the form: 3: User, Helper
  section End
    Read the mail: 2: User
```

### Agents

It shows the tasks of agents and what they share. The first line is `agentflow-beta TB`.

```mermaid
agentflow-beta TB
  global
    notes["Shared notes"]@{ shape: refdoc }
  end
  flow writer["Writer"]
    draft["Write a draft"]@{ shape: task }
    draft -.- notes
  end
```

## Data and code

### Class diagram

It shows the types of a program. The first line is `classDiagram`.

```mermaid
classDiagram
  class Run {
    +String id
    +Date begin
    +start() void
  }
  class Step
  Run <|-- Job
  Run "1" o-- "*" Step : has
  note for Run "One start of the tests"
```

### Data model

It shows the tables of a database. The first line is `erDiagram`.

```mermaid
erDiagram
  USER ||--o{ RUN : starts
  RUN ||--|{ STEP : has
  RUN {
    string id PK
    date begin
    string user_id FK
  }
```

### Requirements

It shows what a system must do, and what does it. The first line is `requirementDiagram`.

```mermaid
requirementDiagram
  requirement speed {
    id: 1
    text: Starts fast.
    risk: high
    verifymethod: test
  }
  element graph {
    type: component
  }
  graph - satisfies -> speed
```

### File tree

It shows folders and files. The first line is `treeView-beta`.

```mermaid
treeView-beta
├── packages/
│   ├── ui/
│   │   └── button.tsx
│   └── graph/
└── README.md
```

### Packet

It shows the bits of a message. The first line is `packet-beta`.

```mermaid
packet-beta
  0-15: "Source port"
  16-31: "Target port"
  32-63: "Sequence number"
```

### Grammar

It shows the rules of a language. The first line is `railroad-ebnf-beta`.

```mermaid
railroad-ebnf-beta
title "Number"

sign = "+" | "-" ;
number = sign? digit+ ;
```

### Git history

It shows branches and commits. The first line is `gitGraph`.

```mermaid
gitGraph
  commit id: "Start"
  branch feat
  commit
  commit tag: "beta"
  checkout main
  commit
  merge feat
  branch fix
  commit
```

### Events

It shows commands, events and views in their order. The first line is `eventmodeling`.

```mermaid
eventmodeling

tf 01 ui CartUI
tf 02 cmd AddItem [[Item]]
tf 03 evt ItemAdded [[Item]]

data Item {
  name: string
}
```

## Systems

### Architecture

It shows the servers and stores of a system. The first line is `architecture-beta`.

```mermaid
architecture-beta
  group api(cloud)[API]
  service db(database)[Database] in api
  service server(server)[Server] in api
  service disk(disk)[Backup]
  db:L -- R:server
  disk:T -- B:db
```

### System context

It shows the persons and the systems around a system. The first line is `C4Context`.

```mermaid
C4Context
  title Runs
  Person(user, "User", "Starts a run")
  System(app, "Nodaic", "Shows the run")
  System_Ext(mail, "Mail", "Sends a message")
  Rel(user, app, "Uses")
  Rel(app, mail, "Sends")
```

### Block diagram

It shows parts in a grid that you arrange. The first line is `block-beta`.

```mermaid
block-beta
  columns 3
  a["Web"] b["API"] c[("Store")]
  a --> b
  b --> c
```

### Use cases

It shows what each person can do. The first line is `usecase-beta`.

```mermaid
usecase-beta
actor User("User")
actor Admin("Admin")
User --> Start
Admin --> Start
Admin --> Delete
```

### Wardley map

It shows the parts of a business, and how old they are. The first line is `wardley-beta`.

```mermaid
wardley-beta
title Parts
component User [0.95, 0.60]
component Page [0.70, 0.60]
component Server [0.30, 0.80]
User -> Page
Page -> Server
```

## Plans

### Schedule

It shows tasks with their dates. The first line is `gantt`.

```mermaid
gantt
  title Release
  dateFormat YYYY-MM-DD
  section Build
  Compile :done, a, 2026-01-01, 3d
  Test :active, b, after a, 2d
  section Ship
  Check :c, after b, 1d
  Release :crit, d, after c, 1d
  Party :milestone, after d, 0d
```

### Timeline

It shows what happened in each year. The first line is `timeline`.

```mermaid
timeline
  title History
  section First year
    2024 : Start
    2025 : First look : Icon
  section Now
    2026 : Release
```

### Board

It shows tasks in columns. The first line is `kanban`.

```mermaid
kanban
  todo[To do]
    a[Write the page]
    b[Check the links]@{ priority: 'High' }
  done[Done]
    c[Draw the icon]
```

## Numbers

### Pie chart

It shows the parts of one total. The first line is `pie showData`.

```mermaid
pie showData
  title Runs
  "Passed" : 60
  "Failed" : 14
  "Stopped" : 10
  "Waits" : 8
  "Runs" : 8
```

### Bars and lines

It shows numbers for some categories. A [chart](charts.md) can do more. The first line is `xychart-beta`.

```mermaid
xychart-beta
  title "Time of a run"
  x-axis [Mon, Tue, Wed, Thu]
  y-axis "Minutes" 0 --> 10
  bar [5, 6, 4, 3]
  line [5, 6, 4, 3]
```

### Radar chart

It shows some qualities of two or three things. The first line is `radar-beta`.

```mermaid
radar-beta
  title Looks
  axis a["Speed"], b["Size"], c["Access"], d["Text"]
  curve paper["Paper"]{4, 3, 5, 4}
  curve transit["Transit"]{4, 3, 5, 5}
  max 5
```

### Quadrant chart

It shows things with two qualities. The first line is `quadrantChart`.

```mermaid
quadrantChart
  title Work
  x-axis Small --> Large
  y-axis Low --> High
  quadrant-1 Plan
  quadrant-2 Do now
  quadrant-3 Leave
  quadrant-4 Ask
  Icon: [0.3, 0.7]
  Table: [0.7, 0.8]
```

### Flow of amounts

It shows how much goes from one step to the next. The first line is `sankey-beta`.

```mermaid
sankey-beta

Runs,Passed,60
Runs,Failed,14
Failed,Repeated,10
Failed,Stopped,4
```

### Treemap

It shows parts that have parts. The first line is `treemap`.

```mermaid
treemap
"Packages"
    "ui": 40
    "graph": 25
"Site"
    "Pages": 20
    "Examples": 15
```

## Ideas

### Mind map

It shows a subject and what belongs to it. The first line is `mindmap`.

```mermaid
mindmap
  root((Nodaic))
    Looks
      Paper
      Transit
    Packages
      Table
      Chat
    Tests
      Browsers
```

### Causes

It shows the possible reasons for a problem. The first line is `ishikawa`.

```mermaid
ishikawa
    Slow tests
    Computer
        Old disk
    Tests
        Too many waits
        No parallel runs
    Data
        Large files
```

### Sets

It shows what two or three groups share. The first line is `venn-beta`.

```mermaid
venn-beta
  set A["Design"]
  set B["Code"]
  union A,B["System"]
```

### Cynefin

It shows how well you know a problem. The first line is `cynefin-beta`.

```mermaid
cynefin-beta
  title Work
  complex
    "New market"
  complicated
    "New rule"
  clear
    "Price list"
  chaotic
    "Outage"
  complex --> complicated : "Pattern found"
```

## Know the differences

A text gives the same parts and the same connections as in the official pictures. These things are different:

- **The forms of a flowchart.** Each step is a card or a station, and a small mark says its form. A step does not become
  a large diamond or a cylinder. A form without a mark, for example a cloud, is a normal step.
- **The direction in a group.** The complete flowchart has one direction.
- **Two shades of one color.** Both become the same tone of the look.
- **Pictures and icons.** A picture, an icon of Font Awesome and an icon of an own package do not come in. An architecture
  has the icons `cloud`, `database`, `disk`, `internet` and `server`.
- **Formulas.** A text between `$$` stays a text.
- **Themes.** `theme`, `themeVariables`, `themeCSS`, the look `handDrawn` and the curves of the lines do nothing.
- **Clicks.** A `click` with a function does nothing. In a flowchart, the tip of a link does not show.
