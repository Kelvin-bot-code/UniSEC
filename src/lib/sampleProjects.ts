import { MiniProject } from '../types';

function makeProofSvg(title: string, subtitle: string, accent: string, metric: string): string {
  const safeTitle = title.replace(/[<>&'"]/g, '');
  const safeSub = subtitle.replace(/[<>&'"]/g, '');
  const safeMetric = metric.replace(/[<>&'"]/g, '');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'>
    <rect width='640' height='360' fill='#0c0a1d'/>
    <rect x='18' y='18' width='604' height='324' rx='18' fill='#fcfbf6' stroke='#000' stroke-width='5'/>
    <rect x='18' y='18' width='604' height='46' rx='12' fill='${accent}' stroke='#000' stroke-width='4'/>
    <circle cx='46' cy='41' r='7' fill='#ff66a3' stroke='#000' stroke-width='2'/>
    <circle cx='68' cy='41' r='7' fill='#ffd400' stroke='#000' stroke-width='2'/>
    <circle cx='90' cy='41' r='7' fill='#4ade80' stroke='#000' stroke-width='2'/>
    <text x='116' y='47' font-family='monospace' font-size='16' font-weight='bold' fill='#000'>PROOF OF WORK // SEC BUILD</text>
    <text x='42' y='118' font-family='sans-serif' font-size='26' font-weight='900' fill='#0b0f17'>${safeTitle}</text>
    <text x='42' y='152' font-family='monospace' font-size='15' font-weight='bold' fill='#334155'>${safeSub}</text>
    <rect x='42' y='185' width='556' height='74' rx='12' fill='#f4f4f0' stroke='#000' stroke-width='3'/>
    <rect x='60' y='204' width='120' height='36' rx='8' fill='${accent}' stroke='#000' stroke-width='2.5'/>
    <text x='120' y='227' text-anchor='middle' font-family='monospace' font-size='14' font-weight='bold' fill='#000'>${safeMetric}</text>
    <rect x='198' y='210' width='380' height='12' rx='6' fill='#cbd5e1' stroke='#000' stroke-width='2'/>
    <rect x='198' y='210' width='305' height='12' rx='6' fill='#4ade80' stroke='#000' stroke-width='2'/>
    <text x='198' y='244' font-family='monospace' font-size='12' font-weight='bold' fill='#0f172a'>VERIFIED SNAPSHOT • TIMESTAMP LOCKED</text>
    <text x='42' y='310' font-family='monospace' font-size='13' font-weight='bold' fill='#4f46e5'>Saveetha Engineering College • Artifact Verified</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Generates 3 starter SEC student team projects (1 completed, 2 partial active builds)
 * featuring verified students from src/data/realStudents.json across CSE, IT, AIML, AIDS, ECE, IOT, and BME.
 */
export function createSampleProjects(): MiniProject[] {
  const now = Date.now();
  const hr = 3600 * 1000;

  return [
    {
      id: 'proj_sec_bus_radar',
      title: 'Saveetha Smart Bus Radar',
      problemStatement:
        'Eliminate morning campus shuttle wait uncertainty by crowdsourcing live gate check-ins and predicting stop ETAs for 5,000+ commuters.',
      domain: 'Campus Utility',
      techStack: ['React', 'Supabase Realtime', 'Leaflet', 'PWA'],
      visibility: 'public',
      ownerId: 'sec-212223040001',
      ownerAlias: 'aaron_h',
      ownerCohort: "CSE '27",
      selectedMembers: ['aaron_h', 'arularasi_u', 'adithya_v', 'abinaya_a'],
      neurons: [
        {
          id: 'n_bus_1',
          label: 'Route & Stop Schema',
          roleHint: 'Backend',
          progress: 100,
          weight: 20,
          lastSummary: 'Mapped all 24 SEC bus routes + geo-fenced boarding gates in PostgreSQL.',
          contributors: ['aaron_h'],
        },
        {
          id: 'n_bus_2',
          label: 'Live Check-In Stream',
          roleHint: 'Fullstack',
          progress: 100,
          weight: 25,
          lastSummary: 'One-tap student GPS ping syncs across riders in <220ms via Realtime channels.',
          contributors: ['arularasi_u', 'aaron_h'],
        },
        {
          id: 'n_bus_3',
          label: 'Stop ETA Estimator',
          roleHint: 'AI / Data',
          progress: 100,
          weight: 20,
          lastSummary: 'Rolling morning traffic smoothing predicts next-stop ETA within ±90 seconds.',
          contributors: ['adithya_v'],
        },
        {
          id: 'n_bus_4',
          label: 'Commuter Map UI',
          roleHint: 'Frontend',
          progress: 100,
          weight: 20,
          lastSummary: 'Mobile-first route cards & dark/cream stop pins approved from Figma prototype.',
          contributors: ['abinaya_a'],
        },
        {
          id: 'n_bus_5',
          label: 'Gate Field Trial',
          roleHint: 'QA',
          progress: 100,
          weight: 15,
          lastSummary: 'Tested with 38 morning riders on Poonamallee & Tambaram routes at 7:40 AM.',
          contributors: ['aaron_h', 'arularasi_u'],
        },
      ],
      contributions: [
        {
          id: 'c_bus_4',
          neuronId: 'n_bus_5',
          neuronLabel: 'Gate Field Trial',
          authorAlias: 'arularasi_u',
          authorDept: 'IT',
          summary: 'Logged 38 live morning check-ins across Routes 4 & 11; p95 UI update latency measured at 210ms.',
          artifactLink: 'https://unisec-sigma.vercel.app',
          proofType: 'live_url',
          proofImageDataUrl: makeProofSvg(
            'Bus Radar Live Trial',
            '38 Morning Check-ins Verified • Routes 4 & 11',
            '#9eff00',
            '100% SHIPPED'
          ),
          proofFileName: 'bus_radar_trial.svg',
          aiScore: 96,
          progressDelta: 100,
          aiFeedback: 'Field telemetry proves sub-second sync across active student commuters.',
          aiNextStep: 'All milestones complete — project eligible for completion bonus!',
          coinsAwarded: 182,
          createdAt: now - 4 * hr,
        },
        {
          id: 'c_bus_3',
          neuronId: 'n_bus_4',
          neuronLabel: 'Commuter Map UI',
          authorAlias: 'abinaya_a',
          authorDept: 'CSE',
          summary: 'Finalized mobile stop drawer, high-contrast pin cards, and offline timetable fallback.',
          artifactLink: 'https://www.figma.com/community',
          proofType: 'figma',
          proofImageDataUrl: makeProofSvg(
            'Commuter Map UI Spec',
            'Figma Mobile Frames + Route Pin Kit by @abinaya_a',
            '#f3e8ff',
            'FIGMA APPROVED'
          ),
          proofFileName: 'commuter_map_figma.svg',
          aiScore: 92,
          progressDelta: 100,
          aiFeedback: 'Clean commuter-first layout with clear tap targets and offline state.',
          aiNextStep: 'Hand off map tokens to Gate Field Trial.',
          coinsAwarded: 60,
          createdAt: now - 14 * hr,
        },
        {
          id: 'c_bus_2',
          neuronId: 'n_bus_3',
          neuronLabel: 'Stop ETA Estimator',
          authorAlias: 'adithya_v',
          authorDept: 'AIDS',
          summary: 'Evaluated sliding-window segment speed average across 120 historical morning rides in Colab.',
          artifactLink: 'https://colab.research.google.com',
          proofType: 'colab',
          aiScore: 90,
          progressDelta: 100,
          aiFeedback: 'Backtest confirms ±85s MAE during 7:30–8:30 AM peak traffic.',
          aiNextStep: 'Deploy smoothing weights into edge worker.',
          coinsAwarded: 59,
          createdAt: now - 22 * hr,
        },
        {
          id: 'c_bus_1',
          neuronId: 'n_bus_1',
          neuronLabel: 'Route & Stop Schema',
          authorAlias: 'aaron_h',
          authorDept: 'CSE',
          summary: 'Created 24 Saveetha bus route definitions, boarding geofences, and Supabase realtime table.',
          artifactLink: 'https://github.com/Kelvin-bot-code/UniSEC',
          proofType: 'github',
          aiScore: 94,
          progressDelta: 100,
          aiFeedback: 'Well-normalized route & live telemetry schema.',
          aiNextStep: 'Connect live check-in events from commuter UI.',
          coinsAwarded: 61,
          createdAt: now - 30 * hr,
        },
      ],
      overallProgress: 100,
      aiHealthScore: 96,
      aiReviewNote: 'All 5 milestone neurons shipped cleanly with live field proof and full cross-branch equity.',
      aiNextPriority: 'Project complete! Share live demo link in Campus Mindsets board.',
      completedBonusAwarded: true,
      createdAt: now - 34 * hr,
      updatedAt: now - 4 * hr,
    },
    {
      id: 'proj_sec_exam_rag',
      title: 'SEC Question Bank RAG Tutor',
      problemStatement:
        'Index past Saveetha & Anna University CIA papers by unit & weightage to generate step-by-step derivations and practice drills.',
      domain: 'AI & ML',
      techStack: ['Python', 'Google Colab', 'Gemini Flash', 'React'],
      visibility: 'public',
      ownerId: 'sec-212223220001',
      ownerAlias: 'aathi_s',
      ownerCohort: "AIML '27",
      selectedMembers: ['aathi_s', 'aishwarya_v', 'abdur_h', 'aaron_r'],
      neurons: [
        {
          id: 'n_rag_1',
          label: 'CIA Paper OCR Extractor',
          roleHint: 'AI / ML',
          progress: 100,
          weight: 20,
          lastSummary: 'Cleaned PDF/image OCR pipeline across 48 CSE & AIML CIA question sets.',
          contributors: ['aathi_s'],
        },
        {
          id: 'n_rag_2',
          label: 'Unit Embedding Index',
          roleHint: 'Backend',
          progress: 100,
          weight: 25,
          lastSummary: 'Benchmarked chunk overlap=120 with top-5 unit recall at 93.4% in Colab.',
          contributors: ['aishwarya_v'],
        },
        {
          id: 'n_rag_3',
          label: 'Step-by-Step Solver',
          roleHint: 'AI Integration',
          progress: 60,
          weight: 25,
          lastSummary: '13-mark structured derivation prompt working; working on diagram formulas next.',
          contributors: ['abdur_h'],
        },
        {
          id: 'n_rag_4',
          label: 'Revision Flash UI',
          roleHint: 'Frontend',
          progress: 30,
          weight: 20,
          lastSummary: 'Uploaded Figma wireframes for Unit 1–5 heatmap & mock quiz view.',
          contributors: ['aaron_r'],
        },
        {
          id: 'n_rag_5',
          label: 'Accuracy Eval Suite',
          roleHint: 'QA',
          progress: 0,
          weight: 10,
          lastSummary: 'Pending ground-truth grading against 25 solved question papers.',
          contributors: [],
        },
      ],
      contributions: [
        {
          id: 'c_rag_3',
          neuronId: 'n_rag_4',
          neuronLabel: 'Revision Flash UI',
          authorAlias: 'aaron_r',
          authorDept: 'IT',
          summary: 'Designed clickable Unit 1–5 topic frequency bars and instant derivation reveal cards.',
          artifactLink: 'https://www.figma.com',
          proofType: 'figma',
          proofImageDataUrl: makeProofSvg(
            'Unit Heatmap Wireframe',
            'Figma Draft v1 • Unit Frequency + Flash Cards',
            '#ffd400',
            '30% UI WIREFRAME'
          ),
          proofFileName: 'rag_tutor_ui.svg',
          aiScore: 81,
          progressDelta: 30,
          aiFeedback: 'Clear visual hierarchy linking syllabus units directly to solved CIA prompts.',
          aiNextStep: 'Implement React quiz drawer & wire solver response stream.',
          coinsAwarded: 53,
          createdAt: now - 5 * hr,
        },
        {
          id: 'c_rag_2',
          neuronId: 'n_rag_3',
          neuronLabel: 'Step-by-Step Solver',
          authorAlias: 'abdur_h',
          authorDept: 'CSE',
          summary: 'Built JSON rubric prompt outputting 2-mark & 13-mark marking breakdowns cleanly.',
          proofType: 'screenshot',
          proofImageDataUrl: makeProofSvg(
            'Solver JSON Eval',
            '2-Mark & 13-Mark Step Breakdown Output',
            '#1ac2ff',
            '60% CORE READY'
          ),
          proofFileName: 'solver_output_capture.jpg',
          aiScore: 86,
          progressDelta: 60,
          aiFeedback: 'Strong rubric structure aligned with Anna Univ answer scheme formatting.',
          aiNextStep: 'Handle math equations and state diagram step descriptions.',
          coinsAwarded: 56,
          createdAt: now - 11 * hr,
        },
        {
          id: 'c_rag_1',
          neuronId: 'n_rag_2',
          neuronLabel: 'Unit Embedding Index',
          authorAlias: 'aishwarya_v',
          authorDept: 'AIML',
          summary: 'Ran retrieval evaluation notebook over 48 CIA papers hitting 93.4% top-5 syllabus unit recall.',
          artifactLink: 'https://colab.research.google.com',
          proofType: 'colab',
          aiScore: 91,
          progressDelta: 100,
          aiFeedback: 'Quantitative recall validation across syllabus units is solid.',
          aiNextStep: 'Expose filtered unit query endpoint for solver pipeline.',
          coinsAwarded: 59,
          createdAt: now - 19 * hr,
        },
      ],
      overallProgress: 66,
      aiHealthScore: 88,
      aiReviewNote: 'Strong AI pipeline momentum (66% complete); frontend UI and ground-truth accuracy tests remain.',
      aiNextPriority: 'Finish Step-by-Step Solver (60% -> 100%) and hook up Revision Flash UI.',
      completedBonusAwarded: false,
      createdAt: now - 24 * hr,
      updatedAt: now - 5 * hr,
    },
    {
      id: 'proj_sec_lab_iot',
      title: 'Smart Lab Attendance & Power Node',
      problemStatement:
        'Automate 7th-hour lab roll calls using ESP32 RFID beacons while cutting idle projector and AC draw by 30% per classroom.',
      domain: 'IoT & Systems',
      techStack: ['ESP32', 'Wokwi', 'MQTT', 'React'],
      visibility: 'selected',
      ownerId: 'sec-212223060001',
      ownerAlias: 'aadhithya_v',
      ownerCohort: "ECE '27",
      selectedMembers: ['aadhithya_v', 'aadithya_r', 'aashika_r', 'alan_b'],
      neurons: [
        {
          id: 'n_iot_1',
          label: 'ESP32 Circuit & Wokwi',
          roleHint: 'Hardware',
          progress: 100,
          weight: 20,
          lastSummary: 'Verified RC522 RFID + 2-channel relay pinout and simulated clean boot in Wokwi.',
          contributors: ['aadhithya_v'],
        },
        {
          id: 'n_iot_2',
          label: 'RFID Debounce Firmware',
          roleHint: 'Embedded C++',
          progress: 70,
          weight: 25,
          lastSummary: 'Batch MQTT payload queueing tested across 32 rapid student card taps without drops.',
          contributors: ['aadithya_r'],
        },
        {
          id: 'n_iot_3',
          label: 'Idle Relay Automation',
          roleHint: 'IoT / Power',
          progress: 35,
          weight: 20,
          lastSummary: 'PIR + PIR-timeout relay cut logic verified on test bench lamp load.',
          contributors: ['alan_b'],
        },
        {
          id: 'n_iot_4',
          label: 'Faculty Lab Dashboard',
          roleHint: 'Frontend',
          progress: 0,
          weight: 20,
          lastSummary: 'Waiting for MQTT broker topic map before building live attendance table.',
          contributors: [],
        },
        {
          id: 'n_iot_5',
          label: 'Lab Bench Burn-In',
          roleHint: 'QA',
          progress: 0,
          weight: 15,
          lastSummary: 'Scheduled 4-hour Block 3 Lab stress test once dashboard connects.',
          contributors: [],
        },
      ],
      contributions: [
        {
          id: 'c_iot_2',
          neuronId: 'n_iot_2',
          neuronLabel: 'RFID Debounce Firmware',
          authorAlias: 'aadithya_r',
          authorDept: 'IOT',
          summary: 'Implemented SPI ring buffer & 3-second UID debounce so students re-tapping do not duplicate logs.',
          artifactLink: 'https://wokwi.com',
          proofType: 'wokwi',
          proofImageDataUrl: makeProofSvg(
            'ESP32 Wokwi Simulation',
            '32 Card Scans • Zero MQTT Packet Drops',
            '#dcfce7',
            '70% FIRMWARE'
          ),
          proofFileName: 'wokwi_rfid_trace.svg',
          aiScore: 87,
          progressDelta: 70,
          aiFeedback: 'Solid embedded debounce & ring-buffer design for busy lab entries.',
          aiNextStep: 'Add TLS/reconnect backoff when campus Wi-Fi cycles.',
          coinsAwarded: 57,
          createdAt: now - 7 * hr,
        },
        {
          id: 'c_iot_1',
          neuronId: 'n_iot_1',
          neuronLabel: 'ESP32 Circuit & Wokwi',
          authorAlias: 'aadhithya_v',
          authorDept: 'ECE',
          summary: 'Wired ESP32 DevKit v1 + RC522 RFID + opto-isolated relay module and shared circuit snapshot.',
          artifactLink: 'https://wokwi.com',
          proofType: 'screenshot',
          proofImageDataUrl: makeProofSvg(
            'Lab Node Breadboard',
            'ESP32 + RC522 RFID + Relay Schematic Verified',
            '#ffd400',
            '100% WIRING'
          ),
          proofFileName: 'esp32_breadboard.jpg',
          aiScore: 93,
          progressDelta: 100,
          aiFeedback: 'Opto-isolation protects microcontroller from AC relay flyback spikes.',
          aiNextStep: 'Flash firmware onto ESP32 hardware unit.',
          coinsAwarded: 60,
          createdAt: now - 16 * hr,
        },
      ],
      overallProgress: 45,
      aiHealthScore: 85,
      aiReviewNote: 'Hardware schematic complete (100%) and firmware at 70%; faculty dashboard is the next bottleneck.',
      aiNextPriority: 'Ask @aashika_r to scaffold Faculty Lab Dashboard (0%) using MQTT topic schema.',
      completedBonusAwarded: false,
      createdAt: now - 20 * hr,
      updatedAt: now - 7 * hr,
    },
  ];
}
