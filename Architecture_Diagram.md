# Robot Warehouse – Architecture Overview

> Tài liệu ôn tập kiến trúc cho buổi phỏng vấn Symbotic 3D Web Engineer.  
> Nội dung được tổng hợp từ `ARCHITECTURE_PLAN.md` và `Guide_Step_4.md` của project.

## 1. Tổng quan kiến trúc

Project được tổ chức theo hướng tách biệt **Presentation (React)**, **Engine**, **Behaviour** và **3D Rendering (Three.js/WebGL)**.

React chịu trách nhiệm giao diện và điều khiển người dùng. Engine quản lý vòng đời và thứ tự thực thi. Behaviour chứa logic simulation/3D. Three.js cung cấp scene graph, camera, geometry, material và renderer.

```mermaid
flowchart TB
    subgraph UI["Presentation Layer - React"]
        Pages["Pages<br/>Base / Manipulator / Fleet"]
        Canvas["RobotCanvas<br/>Engine Host"]
        Controls["UI Controls<br/>Sliders / Follow / Selection"]
        Panel["PerformancePanel"]
    end

    subgraph STATE["Shared UI State"]
        Store["UI State Store"]
        Selection["Selection State"]
        Metrics["Metrics & Telemetry"]
    end

    subgraph ENGINE["Engine Layer"]
        Engine["Engine"]
        Time["Time"]
        Input["Input"]
        Scene["Scene"]
        Component["Component Lifecycle"]
        Render["RenderSystem"]
        Resource["ResourceTracker"]
    end

    subgraph BEHAVIOUR["Behaviour Layer"]
        Drive["DifferentialDrive"]
        Actor["RobotActor"]
        Manipulator["ManipulatorRig"]
        Fleet["Fleet"]
        Camera["OrbitCamera"]
        Trail["Trail"]
        Telemetry["TelemetryReporter"]
        Stage["Stage"]
    end

    subgraph THREE["Three.js / WebGL"]
        SceneGraph["THREE.Scene / Object3D"]
        Camera3D["Camera"]
        Renderer["WebGLRenderer"]
        Assets["GLB / Geometry / Materials"]
        Instances["InstancedMesh"]
    end

    Pages --> Canvas
    Pages --> Controls
    Canvas --> Engine
    Controls <--> Store
    Panel --> Metrics
    Store --> Selection

    Engine --> Time
    Engine --> Input
    Engine --> Scene
    Engine --> Component
    Engine --> Render
    Render --> Resource

    Scene --> Drive
    Scene --> Actor
    Scene --> Manipulator
    Scene --> Fleet
    Scene --> Camera
    Scene --> Trail
    Scene --> Telemetry
    Scene --> Stage

    Drive --> SceneGraph
    Actor --> Assets
    Manipulator --> Assets
    Fleet --> Instances
    Fleet --> SceneGraph
    Camera --> Camera3D
    Stage --> SceneGraph
    Render --> Renderer
    Renderer --> SceneGraph
    Renderer --> Camera3D

    Drive <--> Store
    Fleet <--> Selection
    Telemetry --> Metrics
    Render --> Metrics
```

### Trách nhiệm của từng layer

| Layer | Trách nhiệm |
|---|---|
| Presentation – React | Pages, controls, sliders, selection UI, performance panel |
| Shared UI State | Trao đổi trạng thái giữa React UI và engine/behaviours |
| Engine | Quản lý time, input, component lifecycle, scene phases và render |
| Behaviour | Logic chuyển động, robot actor, manipulator, fleet, camera, trail, telemetry |
| Three.js / WebGL | Scene graph, camera, model assets, instancing và rendering |

## 2. Simulation Loop – Thứ tự thực thi mỗi frame

Engine sử dụng `requestAnimationFrame` làm nhịp render bên ngoài, nhưng tự quản lý các phase bên trong. Simulation chuyển động có thể chạy theo fixed timestep thông qua accumulator.

```mermaid
flowchart TD
    RAF["requestAnimationFrame"] --> Time["Time.tick()"]
    Time --> Input["Input.beginFrame()"]
    Input --> Start["Start()"]
    Start --> Fixed{"Fixed timestep<br/>accumulator"}
    Fixed -->|"Còn bước simulation"| FixedUpdate["FixedUpdate()"]
    FixedUpdate --> Fixed
    Fixed -->|"Đã xử lý đủ bước"| Update["Update()"]
    Update --> Late["LateUpdate()"]
    Late --> Render["RenderSystem.render()"]
    Render --> End["EndOfFrame"]
    End --> Destroy["Deferred Destroy"]
    Destroy --> InputEnd["Input.endFrame()"]
    InputEnd --> Stats["Sample Stats (~4 Hz)"]
    Stats --> RAF
```

### Ý nghĩa từng phase

| Phase | Trách nhiệm |
|---|---|
| `Time.tick()` | Tính delta time, clamp thời gian frame và cập nhật frame counter |
| `Input.beginFrame()` | Chụp trạng thái bàn phím/chuột; tính `Down`, `Up` và input delta |
| `Start()` | Khởi tạo component lần đầu sau khi được thêm vào scene |
| `FixedUpdate()` | Chạy logic simulation với fixed timestep; có thể chạy nhiều lần trong một frame render |
| `Update()` | Xử lý input, command, selection và joint target |
| `LateUpdate()` | Chạy sau update của các behaviour; ví dụ camera follow và trail |
| `Render()` | Render scene và camera qua WebGLRenderer |
| `EndOfFrame` | Xử lý deferred destroy, kết thúc input frame và lấy mẫu metrics |

### Component lifecycle

```mermaid
flowchart LR
    Awake --> OnEnable --> Start
    Start --> Update
    Start --> FixedUpdate
    Start --> LateUpdate
    Update --> OnDisable
    FixedUpdate --> OnDisable
    LateUpdate --> OnDisable
    OnDisable --> OnDestroy
```

`Update`, `FixedUpdate` và `LateUpdate` là các phase lặp lại trong quá trình component hoạt động; sơ đồ trên chỉ minh họa vòng đời tổng quát, không biểu diễn thứ tự chạy theo từng frame.

## 3. Engine module structure

```mermaid
flowchart TB
    Engine["Engine.ts"]
    Engine --> Time["Time.ts"]
    Engine --> Input["Input.ts"]
    Engine --> Scene["Scene.ts"]
    Engine --> Render["RenderSystem.ts"]

    Scene --> Component["Component.ts"]
    Scene --> GameObject["GameObject.ts"]

    GameObject --> Object3D["THREE.Object3D"]

    Render --> Resource["ResourceTracker.ts"]
    Render --> WebGL["THREE.WebGLRenderer"]
```

| Module | Vai trò |
|---|---|
| `Engine.ts` | Điều phối engine loop, start và dispose |
| `Time.ts` | `deltaTime`, `fixedDeltaTime`, elapsed time và frame count |
| `Input.ts` | Input snapshot, key down/up, axis, mouse và wheel |
| `Component.ts` | Base class và lifecycle hooks |
| `GameObject.ts` | Đại diện object trong engine, wrap `THREE.Object3D` và components |
| `Scene.ts` | Quản lý GameObjects/components và thực thi các phase |
| `RenderSystem.ts` | Sở hữu WebGLRenderer, resize, DPR và render |
| `ResourceTracker.ts` | Theo dõi và giải phóng geometry, material, texture |

## 4. Behaviour layer

```mermaid
flowchart TB
    Scene["Scene / Component Scheduler"]
    Scene --> Drive["DifferentialDrive"]
    Scene --> Actor["RobotActor"]
    Scene --> Manipulator["ManipulatorRig"]
    Scene --> Fleet["Fleet"]
    Scene --> Camera["OrbitCamera"]
    Scene --> Trail["Trail"]
    Scene --> Telemetry["TelemetryReporter"]
    Scene --> Stage["Stage"]

    Drive --> RobotState["Robot State"]
    RobotState --> Actor
    RobotState --> Telemetry
    Fleet --> RobotState
    Fleet --> Selection["Selection / Follow State"]
    Selection --> Camera
    Manipulator --> JointState["Joint Angles"]
    JointState --> RobotState
```

Một số behaviour quan trọng:

- **DifferentialDrive:** cập nhật trạng thái chuyển động của robot dựa trên tốc độ bánh trái/phải.
- **RobotActor:** đồng bộ trạng thái robot với transform/model trong scene.
- **ManipulatorRig:** ánh xạ joint angles lên các node trong mô hình robot.
- **Fleet:** quản lý nhiều robot, proxy instances, chọn robot và robot đang được điều khiển.
- **OrbitCamera:** xử lý orbit, zoom và follow target.
- **Trail:** hiển thị đường di chuyển.
- **TelemetryReporter:** xuất trạng thái như vị trí, heading và vận tốc.
- **Stage:** quản lý môi trường hiển thị như floor, lighting và shadow.

## 5. Các ranh giới kiến trúc cần nắm khi phỏng vấn

1. **React không chạy simulation loop.** React quản lý UI; không nên gọi `setState` liên tục ở mỗi frame để cập nhật dữ liệu 3D tần suất cao.
2. **Engine quản lý thứ tự thực thi.** Engine gom input, simulation phases, camera update và rendering vào một luồng có thứ tự rõ ràng.
3. **Behaviour chứa logic chuyên biệt.** Mỗi behaviour chịu trách nhiệm một nhóm hành vi thay vì dồn tất cả vào `RobotCanvas`.
4. **Three.js biểu diễn và render thế giới 3D.** `Object3D` cung cấp transform hierarchy; `WebGLRenderer` thực hiện rendering.
5. **Shared state là cầu nối có kiểm soát.** UI gửi lệnh/thay đổi cấu hình; engine/behaviour cập nhật trạng thái và công bố selection/telemetry/metrics cần thiết.
6. **Resource lifecycle phải rõ ràng.** Khi engine bị dispose, cần giải phóng geometry, material, texture, renderer và các listener/tài nguyên liên quan.

## 6. Những trade-off cần trình bày

### Lợi ích của Engine Layer riêng

- Tách trách nhiệm, giảm độ phức tạp của `RobotCanvas`.
- Có thứ tự phase rõ ràng, thuận lợi cho simulation và camera.
- Dễ mở rộng behaviour mà không làm component React phình to.
- Có điểm tập trung để quản lý input, time, renderer và cleanup.
- Giảm việc React re-render ở tần suất frame rate.

### Chi phí và rủi ro

- Phải tự xây dựng và bảo trì lifecycle, scheduler, input buffering và resource ownership.
- Có thêm abstraction; với ứng dụng 3D nhỏ, kiến trúc này có thể là over-engineering.
- Cần quy định rõ ownership và đồng bộ dữ liệu giữa engine và React.
- Fixed timestep cần xử lý accumulator, giới hạn số bước cập nhật và interpolation nếu muốn render mượt.
- Cần test riêng cho time, input và simulation logic.

## 7. Lưu ý về độ chính xác của tài liệu

`ARCHITECTURE_PLAN.md` ghi trạng thái **draft for review** và nêu rõ chưa có code nào được thay đổi tại thời điểm tài liệu đó được tạo. Vì vậy:

- Đây là bản kiến trúc/plan được mô tả trong tài liệu và các guide, không mặc nhiên chứng minh mọi module đã hoàn thiện trong bản submission.
- Không nên tuyên bố đã đo được mức tăng FPS, memory hoặc hiệu năng nếu không có benchmark thực tế.
- Tài liệu cũng ghi nhận một số phần phụ thuộc vào việc kiểm tra cấu trúc GLB và còn các quyết định mở như fixed timestep, camera implementation và automated tests.

Khi phỏng vấn, hãy phân biệt rõ **đã triển khai**, **đã thiết kế/đề xuất**, và **chưa xác minh bằng benchmark hoặc test**.

## 8. Câu hỏi phỏng vấn liên quan

**Câu 1 – Engine Architecture**

Tại sao bạn quyết định tách một `Engine Layer` riêng thay vì để `RobotCanvas.tsx` trực tiếp quản lý toàn bộ simulation, input, rendering và lifecycle?

Hãy giải thích cả lợi ích về kiến trúc lẫn những chi phí hoặc độ phức tạp mà quyết định này tạo ra.

**Câu 2 – Simulation Loop**

Tại sao cần phân biệt `FixedUpdate`, `Update` và `LateUpdate`? Nếu FPS giảm từ 60 xuống 25, simulation có tiếp tục ổn định không? Hãy giải thích vai trò của fixed timestep, accumulator và interpolation.

---

## 9. Tài liệu tham chiếu trong project

- `ARCHITECTURE_PLAN.md`
- `Guide_Step_4.md`
