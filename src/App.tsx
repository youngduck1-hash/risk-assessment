// @ts-nocheck
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  Shield,
  Check,
  X,
  Plus,
  Trash2,
  Download,
  Share2,
  Printer,
  QrCode,
  Copy,
  Sparkles,
  Camera,
  FileText,
  ClipboardList,
  ClipboardCheck,
  BarChart3,
  Home,
  ChevronLeft,
  ChevronRight,
  Search,
  Users,
  Settings,
  Cloud,
  AlertTriangle,
  PenTool,
  Edit3,
  Info,
  ExternalLink,
  Maximize2,
  Minimize2,
  Play,
  Clock,
  Bell,
} from 'lucide-react';

/* ============================================================================
 * 1. Firebase 실시간 연동 설정 (risk-assessment-df6d2)
 * ========================================================================== */
const firebaseConfig = {
  apiKey: 'AIzaSyAkfFRpAwGqGtr9lH-v2FMzrxbs-FRZfHE',
  authDomain: 'risk-assessment-df6d2.firebaseapp.com',
  projectId: 'risk-assessment-df6d2',
  storageBucket: 'risk-assessment-df6d2.firebasestorage.app',
  messagingSenderId: '667591288783',
  appId: '1:667591288783:web:d811ac5c1b9589da9f14ba',
  measurementId: 'G-0KZ6MB9SM1',
};

const APP_ID = 'eland-cso-risk-app';

let appInstance = null;
let auth = null;
let db = null;

try {
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(appInstance);
  db = getFirestore(appInstance);
} catch (err) {
  console.warn('Firebase 초기화 건너뜀 (오프라인/로컬 모드 동작):', err);
}

/* ============================================================================
 * 2. 마스터 데이터 (40개 지점, 소속, 직책, 재해유형, 초기 샘플 데이터)
 * ========================================================================== */
const BRANCHES = [
  { code: '7204', name: '중계점' },
  { code: '7206', name: '안양점' },
  { code: '7209', name: '분당점' },
  { code: '7214', name: '해운대점' },
  { code: '7215', name: '천호2점' },
  { code: '7217', name: '불광점' },
  { code: '7219', name: '고잔점' },
  { code: '7305', name: 'NC포항점' },
  { code: '8201', name: '일산점' },
  { code: '8202', name: '야탑점' },
  { code: '8203', name: '인천점' },
  { code: '8204', name: '평택점' },
  { code: '8205', name: '평촌2점' },
  { code: '8206', name: '강남점' },
  { code: '8208', name: '동수원' },
  { code: '8212', name: '순천점' },
  { code: '8215', name: '산본점' },
  { code: '8216', name: '울산점' },
  { code: '8217', name: '광명점' },
  { code: '8218', name: '괴정점' },
  { code: '8219', name: '울산2점' },
  { code: '8220', name: '창원점' },
  { code: '8222', name: '부천점' },
  { code: '8223', name: '덕천점' },
  { code: '8224', name: '송파점' },
  { code: '8227', name: '강서점' },
  { code: '8228', name: '충장점' },
  { code: '8229', name: '부산대점' },
  { code: '8230', name: '전주점' },
  { code: '8233', name: '광주역점' },
  { code: '8235', name: '중앙로역점' },
  { code: '8237', name: '수원터미널점' },
  { code: '8239', name: '경산점' },
  { code: '8241', name: '청주점' },
  { code: '8242', name: '신구로점' },
  { code: '8243', name: '대전유성점' },
  { code: '8501', name: '쇼핑점' },
  { code: '8502', name: '수성점' },
  { code: '8503', name: '구미점' },
  { code: '8504', name: '강북점' },
];

const DEPARTMENTS = ['경영지원', '영업팀', '킴스', 'SC팀', '시설팀', '미화/보안팀', '기타'];
const POSITIONS = ['지점장', '지원실장', '관리팀장', '시설소장', '시설팀', '팀장', '담당(팀원)', '기타'];
const HAZARD_TYPES = [
  '추락(떨어짐)',
  '끼임(협착)',
  '부딪힘(충돌)',
  '맞음(낙하,비래)',
  '깔림(무너짐)',
  '전도(넘어짐)',
  '직접입력',
];

const DEPLOYED_DOMAIN = 'https://risk-assessment-neon.vercel.app';
const OPENING_IMAGE_CANDIDATES = ['/opening-1080x1920.png', '/opening-1080x1920.jpg'];
const ICON_IMAGE_CANDIDATES = ['/icon-192.png', '/icon-512-remark.png', '/icon-180.png'];

// 지점별 청취조사표 직행 QR/URL 생성 (risk-assessment-neon.vercel.app 연동)
const buildSurveyShareUrl = (branchCode = '8203', branchName = '인천점') => {
  const cleanCode = String(branchCode || '8203').trim();
  const isKnownBranch = BRANCHES.some((b) => b.code === cleanCode);
  if (isKnownBranch) {
    return `${DEPLOYED_DOMAIN}/?mode=survey&branchCode=${encodeURIComponent(cleanCode)}`;
  }
  return `${DEPLOYED_DOMAIN}/?mode=survey&branchCode=${encodeURIComponent(
    cleanCode
  )}&branch=${encodeURIComponent(branchName || '')}`;
};

// QR 코드/URL 접속 파라미터(?mode=survey&branchCode=...) 분석
const parseUrlSurveyParams = () => {
  if (typeof window === 'undefined') {
    return { isSurveyMode: false, branchCode: '8203', branchName: '인천점' };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const isSurveyMode = params.get('mode') === 'survey';
    const rawCode = (params.get('branchCode') || '').trim();
    const rawBranch = (params.get('branch') || '').trim();
    const matched = BRANCHES.find((b) => b.code === rawCode || b.name === rawBranch);
    return {
      isSurveyMode,
      branchCode: matched ? matched.code : rawCode || '8203',
      branchName: matched ? matched.name : rawBranch || '인천점',
    };
  } catch {
    return { isSurveyMode: false, branchCode: '8203', branchName: '인천점' };
  }
};

const INITIAL_BRANCH_USERS = [
  { id: 'usr-8203-1', branchCode: '8203', branchName: '인천점', dept: '경영지원', position: '지점장', name: '임경섭' },
  { id: 'usr-8203-2', branchCode: '8203', branchName: '인천점', dept: '경영지원', position: '지원실장', name: '김영덕' },
  { id: 'usr-8203-3', branchCode: '8203', branchName: '인천점', dept: '시설팀', position: '관리팀장', name: '김명호' },
  { id: 'usr-8227-1', branchCode: '8227', branchName: '강서점', dept: '경영지원', position: '지점장', name: '박성훈' },
  { id: 'usr-8227-2', branchCode: '8227', branchName: '강서점', dept: '경영지원', position: '지원실장', name: '이정민' },
  { id: 'usr-8227-3', branchCode: '8227', branchName: '강서점', dept: '시설팀', position: '관리팀장', name: '최현우' },
];

const INITIAL_REGULATIONS = [
  { id: 'reg-2026-4', year: 2026, date: '2026-06-10', title: '26년 4차 관리규정', author: '김영덕', fileName: '2026_4차_실시규정.pdf', fileData: '', fileType: 'application/pdf' },
  { id: 'reg-2026-3', year: 2026, date: '2026-04-10', title: '26년 3차 관리규정', author: '김영덕', fileName: '2026_3차_실시규정.pdf', fileData: '', fileType: 'application/pdf' },
  { id: 'reg-2026-2', year: 2026, date: '2026-02-10', title: '26년 2차 관리규정', author: '김영덕', fileName: '2026_2차_실시규정.pdf', fileData: '', fileType: 'application/pdf' },
  { id: 'reg-2026-1', year: 2026, date: '2026-01-10', title: '26년 1차 관리규정', author: '김영덕', fileName: '2026_1차_실시규정.pdf', fileData: '', fileType: 'application/pdf' },
];

const INITIAL_SURVEYS = [
  {
    id: 'srv-1',
    location: '2층 그루브라인 더블에잇 사이',
    content: '바닥 타일이 들떠 있어 고객 및 직원이 이동 중 발이 걸려 넘어질 뻔함',
    title: '2층 통로 바닥 타일 들뜸으로 인한 전도 위험',
    hazardType: '전도(넘어짐)',
    photo: '',
    author: '김영덕 / 지원실장',
    brand: '아디다스',
    createdAt: '2026-12-01',
  },
  {
    id: 'srv-2',
    location: '지하 1층 화물 엘리베이터 앞',
    content: '대차 적재 물품 하역 시 문 닫힘 센서가 느려 손 끼임 우려',
    title: '화물 엘리베이터 문 닫힘 시 작업자 손 끼임 위험',
    hazardType: '끼임(협착)',
    photo: '',
    author: '김명호 / 관리팀장',
    brand: '킴스클럽',
    createdAt: '2026-12-03',
  },
];

const INITIAL_ASSESSMENTS = [
  {
    id: 'asmt-2026-q1',
    year: 2026,
    startMonth: 1,
    endMonth: 12,
    title: '2026년 1분기 위험성평가',
    workPeriod: '2026년 1~12월',
    createdAt: '2026-12-07 09:30',
    author: '김영덕',
    branchCode: '8203',
    branchName: '인천점',
    approvers: [
      { id: 'usr-8203-3', name: '김명호', position: '관리팀장', signed: true, signedAt: '2026-12-06 10:00', signatureImg: '' },
      { id: 'usr-8203-2', name: '김영덕', position: '지원실장', signed: true, signedAt: '2026-12-06 10:15', signatureImg: '' },
      { id: 'usr-8203-1', name: '임경섭', position: '지점장', signed: false, signedAt: '', signatureImg: '' },
    ],
    referrers: [],
    items: [
      {
        id: 'item-1',
        hazardType: '전도(넘어짐)',
        customHazard: '',
        location: '2층 그루브라인 더블에잇 사이',
        title: '2층 매장 통로 바닥 타일 들뜸, 전도 위험',
        currentMeasure: '주의 표지판 임시 설치 및 순찰 강화',
        beforeFreq: 2,
        beforeSev: 2,
        beforePhoto: '',
        countermeasure: '들뜬 바닥 타일 전면 교체 보수공사 및 미끄럼 방지 시공',
        dueDate: '2026-12-15',
        manager: '관리팀장',
        actionDate: '2026-12-06',
        afterFreq: 1,
        afterSev: 1,
        afterPhoto: '',
      },
      {
        id: 'item-2',
        hazardType: '끼임(협착)',
        customHazard: '',
        location: '지하 1층 하역장 리프트',
        title: '대차 상하차 작업 중 리프트 틈새 발·손 끼임 위험',
        currentMeasure: '안전장갑 착용 및 2인 1조 작업 안내',
        beforeFreq: 2,
        beforeSev: 3,
        beforePhoto: '',
        countermeasure: '리프트 경계 고무 방호커버 설치 및 경고등 점검',
        dueDate: '2026-12-20',
        manager: '시설팀',
        actionDate: '',
        afterFreq: 1,
        afterSev: 2,
        afterPhoto: '',
      },
    ],
  },
];
// 버전 숫자 비교 및 자동 패치(+0.0.1) 계산 유틸
const compareSemVer = (a = 'V0.0.0', b = 'V0.0.0') => {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
};

const bumpPatchVersion = (ver = 'V1.0.0') => {
  const parts = String(ver).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  return `V${parts[0] || 1}.${parts[1] || 0}.${(parts[2] || 0) + 1}`;
};
const INITIAL_VERSION_HISTORY = [
  {
    id: 'ver-150',
    version: 'V1.5.0',
    date: '2026-12-09',
    title: '청취조사표 선택 삭제 · 기기별 자동 로그인 · 알림 배지 · 버전 자동화',
    author: '김영덕',
    notes: [
      '청취조사표(선택) 화면 상단 선택 삭제 버튼 및 클라우드 영구 삭제 기능 추가',
      '스마트폰 기기별 본인 지점·성명 자동 저장 및 접속 시 자동 셋팅 적용',
      '위험성평가 아이콘 파랑 숫자 배지 및 모바일 홈화면 알림 배지(PWA) 연동',
      '모바일 청취조사표 5열 고정 가독성 개선 및 버전업 히스토리 자동 동기화 적용',
    ],
  },
  {
    id: 'ver-140',
    version: 'V1.4.0',
    date: '2026-12-07',
    title: '버전업 히스토리 관리 & 전자서명 재사용·전체 셀 수정 고도화',
    author: '김영덕',
    notes: [
      '버전업 히스토리 등록·수정·삭제 관리 및 로그인 화면 최신 버전 자동 표시 적용',
      '전자결재 1회 손글씨 서명 등록 후 자동 재사용 기능 추가',
      '인쇄/공유 A4 횡 2페이지 모든 셀 텍스트 직접 수정 및 조치(전·후) 사진 등록 지원',
      '실시규정 삭제 항목 영구 삭제 처리 및 첨부파일 다운로드 기능 보완',
    ],
  },
  {
    id: 'ver-130',
    version: 'V1.3.0',
    date: '2026-12-05',
    title: 'Firebase 실시간 클라우드 동기화 및 조치(후) 사진·결재선 개편',
    author: '김영덕',
    notes: [
      'Firebase(risk-assessment-df6d2) 실시간 DB 동기화(onSnapshot) 적용',
      '위험성평가 등록 화면 장소/위험요인/현재안전보건조치 입력창 높이 확대 및 조치(후) 사진 추가',
      '결재선 지정 좌측 카드 상하 3줄(성명/직책 → +결재 → +참조) 레이아웃 개선',
      '청취조사표 재해유형 기본 항목을 "직접작성하기"로 변경',
    ],
  },
  {
    id: 'ver-120',
    version: 'V1.2.0',
    date: '2026-12-03',
    title: '40개 지점 마스터 연동 · 사용자현황 관리 및 오프닝 반영',
    author: '김영덕',
    notes: [
      '40개 지점코드 ↔ 지점명 양방향 자동 매칭 및 인천점(8203) 기본 로그인 설정',
      '지점별 사용자현황(NO/지점코드/지점명/소속/직책/성명) 추가·변경·삭제 기능 구현',
      'E-LAND CSO 오프닝 이미지(opening-1080x1920) 및 앱 아이콘 연결',
    ],
  },
  {
    id: 'ver-110',
    version: 'V1.1.0',
    date: '2026-12-02',
    title: '청취조사표 접속 배치 개선 & 5가지 섹터 원터치 바로가기',
    author: '김영덕',
    notes: [
      '청취조사표 직접 작성하기(상단 파란색) 및 QR 공유용 구글 드라이브 연동(하단 회색)',
      '상단 5가지 섹터 + 홈화면 바로가기 내비게이션 바 추가',
    ],
  },
  {
    id: 'ver-100',
    version: 'V1.0.0',
    date: '2026-12-01',
    title: '지점별 위험성평가 안전관리 시스템(CSO) 최초 출시',
    author: '김영덕',
    notes: [
      '15페이지 위험성평가 표준 프로세스 구축(실시규정·청취조사표·등록·결과·출력공유)',
      'AI 위험요인/재해유형/개선대책 자동 분석 및 A4 가로 2페이지 인쇄·HTML 내보내기 지원',
    ],
  },
];

/* ============================================================================
 * 3. 유틸리티 함수 (날짜, 등급, AI 분석, 파일 압축/읽기, HTML 보고서 생성)
 * ========================================================================== */
const formatToday = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatNowDateTime = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// 각 핸드폰 기기별 본인 로그인 정보 로컬 저장소
const DEVICE_PROFILE_KEY = 'eland_cso_my_device_profile_v1';

const DEFAULT_DEVICE_PROFILE = {
  branchCode: '8203',
  branch: '인천점',
  dept: '경영지원',
  position: '지원실장',
  name: '김영덕',
};

const readDeviceProfile = () => {
  try {
    const raw = localStorage.getItem(DEVICE_PROFILE_KEY);
    if (!raw) return DEFAULT_DEVICE_PROFILE;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.branchCode && parsed.name) {
      return { ...DEFAULT_DEVICE_PROFILE, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_DEVICE_PROFILE;
};
// 청취조사표 영구 삭제 ID 로컬 보관 (복원 원천 차단)
const SURVEY_DELETED_IDS_KEY = 'eland_cso_deleted_survey_ids_v1';
const SURVEY_INITIALIZED_KEY = 'eland_cso_survey_initialized_v1';

const readLocalDeletedSurveyIds = () => {
  try {
    const raw = localStorage.getItem(SURVEY_DELETED_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
};

const writeLocalDeletedSurveyIds = (idSet) => {
  try {
    localStorage.setItem(SURVEY_DELETED_IDS_KEY, JSON.stringify(Array.from(idSet)));
    localStorage.setItem(SURVEY_INITIALIZED_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
};

const writeDeviceProfile = (prof) => {
  try {
    if (!prof || !prof.branchCode || !prof.name?.trim()) return;
    localStorage.setItem(DEVICE_PROFILE_KEY, JSON.stringify(prof));
  } catch {
    // ignore storage errors
  }
};

const REG_STORAGE_KEY = 'eland_cso_regulations_v2';
const REG_DELETED_IDS_KEY = 'eland_cso_deleted_reg_ids_v2';
const REG_INITIALIZED_KEY = 'eland_cso_reg_initialized_v2';

const readLocalDeletedRegIds = () => {
  try {
    const raw = localStorage.getItem(REG_DELETED_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
};

const writeLocalDeletedRegIds = (idSet) => {
  try {
    localStorage.setItem(REG_DELETED_IDS_KEY, JSON.stringify(Array.from(idSet)));
    localStorage.setItem(REG_INITIALIZED_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
};

const readLocalRegulations = () => {
  const deleted = readLocalDeletedRegIds();
  try {
    const initialized = localStorage.getItem(REG_INITIALIZED_KEY) === '1';
    const raw = localStorage.getItem(REG_STORAGE_KEY);
    if (initialized && raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((r) => r && !r.isDeleted && !deleted.has(String(r.id)));
      }
    }
  } catch {
    // ignore
  }
  return INITIAL_REGULATIONS.filter((r) => !deleted.has(String(r.id)));
};

const writeLocalRegulations = (list) => {
  try {
    // 대용량 파일 본문은 IndexedDB와 클라우드 청크에 저장하므로 localStorage에는 메타정보만 보관
    const compact = list.map((r) =>
      r && r.fileData && r.fileData.length > 50000 ? { ...r, fileData: '' } : r
    );
    localStorage.setItem(REG_STORAGE_KEY, JSON.stringify(compact));
    localStorage.setItem(REG_INITIALIZED_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
};

// 실시규정 허용 첨부파일 설정 (PPT, PPTX, PDF, JPG, PNG / 최대 15MB)
const ALLOWED_REG_EXTENSIONS = ['ppt', 'pptx', 'pdf', 'jpg', 'jpeg', 'png'];
const REG_ACCEPT_ATTR =
  '.ppt,.pptx,.pdf,.jpg,.jpeg,.png,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/pdf,image/jpeg,image/png';
const MAX_REG_FILE_BYTES = 15 * 1024 * 1024;
const FIRESTORE_CHUNK_SIZE = 550000;

const getFileExt = (fileName = '') => {
  const parts = String(fileName).split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

const formatFileSize = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
};

const getFileBadgeStyle = (fileName = '') => {
  const ext = getFileExt(fileName);
  if (ext === 'pdf') return 'bg-red-100 text-red-700 border-red-200';
  if (ext === 'ppt' || ext === 'pptx') return 'bg-orange-100 text-orange-700 border-orange-200';
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
    return 'bg-sky-100 text-sky-700 border-sky-200';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200';
};

const isImageFileName = (fileName = '') => ['jpg', 'jpeg', 'png'].includes(getFileExt(fileName));

const validateRegFile = (file) => {
  if (!file) return { ok: false, message: '파일이 선택되지 않았습니다.' };
  const ext = getFileExt(file.name);
  if (!ALLOWED_REG_EXTENSIONS.includes(ext)) {
    return {
      ok: false,
      message: 'PPT, PPTX, PDF, JPG, PNG 파일만 업로드할 수 있습니다.',
    };
  }
  if (file.size > MAX_REG_FILE_BYTES) {
    return {
      ok: false,
      message: `파일 용량은 최대 ${Math.round(MAX_REG_FILE_BYTES / (1024 * 1024))}MB까지 가능합니다.`,
    };
  }
  return { ok: true, ext };
};

const dataUrlToBlob = (dataUrl, fallbackMime = 'application/octet-stream') => {
  const parts = String(dataUrl).split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
};

// 대용량 PPT·PDF·JPG·PNG 파일 로컬 보관용 IndexedDB 헬퍼
const REG_IDB_NAME = 'eland_cso_reg_files_db';
const REG_IDB_STORE = 'files';

const openRegFilesDB = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB 미지원'));
      return;
    }
    const req = indexedDB.open(REG_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(REG_IDB_STORE)) {
        idb.createObjectStore(REG_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const idbSaveRegFile = async (regId, fileData) => {
  try {
    const idb = await openRegFilesDB();
    await new Promise((resolve, reject) => {
      const tx = idb.transaction(REG_IDB_STORE, 'readwrite');
      tx.objectStore(REG_IDB_STORE).put(fileData, String(regId));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore IndexedDB failures
  }
};

const idbLoadRegFile = async (regId) => {
  try {
    const idb = await openRegFilesDB();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(REG_IDB_STORE, 'readonly');
      const req = tx.objectStore(REG_IDB_STORE).get(String(regId));
      req.onsuccess = () => resolve(req.result || '');
      req.onerror = () => reject(req.error);
    });
  } catch {
    return '';
  }
};

const idbDeleteRegFile = async (regId) => {
  try {
    const idb = await openRegFilesDB();
    await new Promise((resolve, reject) => {
      const tx = idb.transaction(REG_IDB_STORE, 'readwrite');
      tx.objectStore(REG_IDB_STORE).delete(String(regId));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
};

const calcGrade = (freq, sev) => Math.max(1, Number(freq || 1) * Number(sev || 1));

const calcActionRate = (items = []) => {
  if (!items || items.length === 0) return 0;
  const done = items.filter((it) => Boolean(it.actionDate && String(it.actionDate).trim())).length;
  return Math.round((done / items.length) * 100);
};

const getSignatureKey = (person) =>
  `${String(person?.name || '').trim()}_${String(person?.position || '').trim()}`
    .replace(/[/.#$\[\]\s]+/g, '_') || 'default_signer';

const compressImageFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 720;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const readAttachmentFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const ext = getFileExt(file.name);
      const fallbackMimeMap = {
        pdf: 'application/pdf',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
      };
      resolve({
        fileName: file.name,
        fileData: e.target.result,
        fileType: file.type || fallbackMimeMap[ext] || 'application/octet-stream',
        fileSize: file.size || 0,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const analyzeSurveyWithAI = (location = '', content = '') => {
  const txt = `${location} ${content}`.toLowerCase();
  let hazardType = '전도(넘어짐)';
  if (txt.includes('사다리') || txt.includes('고소') || txt.includes('추락') || txt.includes('떨어')) {
    hazardType = '추락(떨어짐)';
  } else if (txt.includes('끼임') || txt.includes('문') || txt.includes('엘리베이터') || txt.includes('리프트') || txt.includes('협착')) {
    hazardType = '끼임(협착)';
  } else if (txt.includes('충돌') || txt.includes('부딪') || txt.includes('대차') || txt.includes('카트') || txt.includes('모서리')) {
    hazardType = '부딪힘(충돌)';
  } else if (txt.includes('낙하') || txt.includes('선반') || txt.includes('적재') || txt.includes('맞음')) {
    hazardType = '맞음(낙하,비래)';
  } else if (txt.includes('무너') || txt.includes('전복') || txt.includes('깔림') || txt.includes('파렛트')) {
    hazardType = '깔림(무너짐)';
  }
  const cleanLoc = location.trim() || '현장 구역';
  const snippet = content.trim().slice(0, 28) || '작업 환경 불안전 요소';
  return {
    hazardType,
    title: `${cleanLoc} ${snippet}${content.trim().length > 28 ? '...' : ''} (${hazardType.split('(')[0]} 위험)`,
  };
};

const generateCountermeasureWithAI = (row) => {
  const type = row.hazardType === '직접입력' ? row.customHazard || '' : row.hazardType || '';
  const loc = row.location || '해당 구역';
  if (type.includes('추락')) {
    return `${loc} 고소작업 시 아웃트리거 사다리·안전모 착용 의무화 및 2인 1조 작업 실시`;
  }
  if (type.includes('끼임')) {
    return `${loc} 방호커버·광전센서 정상 작동 점검 및 협착 주의 표지판 부착`;
  }
  if (type.includes('부딪힘')) {
    return `${loc} 반사경·코너 보호대 설치 및 이동 동선 구획선 도색 정비`;
  }
  if (type.includes('맞음')) {
    return `${loc} 상단 적재 높이 기준 준수, 낙하 방지 바 설치 및 정기 정리정돈`;
  }
  if (type.includes('깔림')) {
    return `${loc} 적재 하중 제한 준수, 바닥 수평 확보 및 전도 방지 고정장치 설치`;
  }
  return `${loc} 바닥 단차·들뜸 즉시 보수, 미끄럼 방지 테이프 시공 및 위험 표지판 설치`;
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const buildExportHtml = (assessment, profile, savedSignatures = {}) => {
  if (!assessment) return '';
  const approvers = assessment.approvers || [];
  const items = assessment.items || [];
  const rate = calcActionRate(items);

  const approverCols = (approvers.length > 0
    ? approvers
    : [
        { position: '관리팀장', name: '', signed: false, signedAt: '' },
        { position: '지원실장', name: '', signed: false, signedAt: '' },
        { position: '지점장', name: '', signed: false, signedAt: '' },
      ]
  )
    .slice(0, 3)
    .map((ap, i) => ({
      label: i === 0 ? '1차 결재자' : i === 1 ? '2차 결재자' : '최종 결재자',
      sigImg: ap.signatureImg || savedSignatures[getSignatureKey(ap)] || '',
      ...ap,
    }));

  const rowsPage1 = items
    .map(
      (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td class="wrap">${escapeHtml(it.hazardType === '직접입력' ? it.customHazard : it.hazardType)}</td>
        <td class="wrap">${escapeHtml(it.location)}</td>
        <td class="left wrap">${escapeHtml(it.title)}</td>
        <td class="left wrap">${escapeHtml(it.currentMeasure)}</td>
        <td>${it.beforeFreq || 1}</td>
        <td>${it.beforeSev || 1}</td>
        <td class="red">${calcGrade(it.beforeFreq, it.beforeSev)}</td>
        <td class="left wrap">${escapeHtml(it.countermeasure)}</td>
        <td class="nowrap">${escapeHtml(it.dueDate)}</td>
        <td class="wrap">${escapeHtml(it.manager)}</td>
        <td>${it.afterFreq || 1}</td>
        <td>${it.afterSev || 1}</td>
        <td class="green">${calcGrade(it.afterFreq, it.afterSev)}</td>
      </tr>`
    )
    .join('');

  const rowsPage2 = items
    .map(
      (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td class="left wrap"><strong>${escapeHtml(it.title)}</strong><br/><span style="color:#64748b">${escapeHtml(it.location)}</span></td>
        <td class="left wrap">${escapeHtml(it.countermeasure)}</td>
        <td class="nowrap">${escapeHtml(it.actionDate || '-')}</td>
        <td class="wrap">${escapeHtml(it.manager || '-')}</td>
        <td class="nowrap">${it.actionDate ? '조치완료' : '진행중'}</td>
        <td>${it.beforePhoto ? `<img src="${it.beforePhoto}" class="photo"/>` : '사진 없음'}</td>
        <td>${it.afterPhoto ? `<img src="${it.afterPhoto}" class="photo"/>` : '사진 없음'}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(assessment.title)} - 위험성평가 보고서</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: 'Malgun Gothic', sans-serif; color: #0f172a; margin: 0; padding: 14px; font-size: 11px; }
    .top-bar { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 10px; }
    h1 { margin: 0 0 4px 0; font-size: 18px; color: #0A3244; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #475569; padding: 5px; text-align: center; vertical-align: middle; line-height: 1.4; }
    th { background: #0A3244; color: #fff; font-weight: bold; }
    .meta-table { margin-bottom: 0; }
    .meta-table th { white-space: nowrap; }
    .main-table { margin-top: -1px; }
    .sub-th { background: #2563eb; color: #fff; }
    .left { text-align: left; }
    .wrap { white-space: pre-wrap; word-break: break-word; }
    .nowrap { white-space: nowrap; }
    .red { color: #dc2626; font-weight: bold; }
    .green { color: #059669; font-weight: bold; }
    .sign-table { width: auto; margin-bottom: 0; }
    .sign-table th { background: #f1f5f9; color: #0f172a; padding: 3px 10px; font-size: 10px; white-space: nowrap; }
    .sign-table td { min-width: 82px; height: 42px; font-size: 10px; }
    .page-break { page-break-before: always; padding-top: 8px; }
    .photo { max-width: 150px; max-height: 105px; object-fit: contain; display: block; margin: 0 auto; }
  </style>
</head>
<body>
  <div class="top-bar">
    <div>
      <h1>${escapeHtml(assessment.title)}</h1>
      <div>지점: [${escapeHtml(profile.branchCode)}] ${escapeHtml(profile.branch)} | 작성자: ${escapeHtml(assessment.author)} | 조치율: ${rate}%</div>
    </div>
    <table class="sign-table">
      <tr>${approverCols.map((a) => `<th>${a.label}</th>`).join('')}</tr>
      <tr>${approverCols.map((a) => `<th>${escapeHtml(a.position)}</th>`).join('')}</tr>
      <tr>${approverCols
        .map((a) =>
          a.signed
            ? `<td>${
                a.sigImg
                  ? `<img src="${a.sigImg}" style="max-height:36px;max-width:78px;object-fit:contain;display:block;margin:0 auto;" /><div>${escapeHtml(a.name)}</div>`
                  : `<strong>${escapeHtml(a.name)} (인)</strong>`
              }</td>`
            : '<td>(서명)</td>'
        )
        .join('')}</tr>
      <tr>${approverCols.map((a) => `<td style="height:auto;font-size:9px">${escapeHtml(a.signedAt || '-')}</td>`).join('')}</tr>
    </table>
  </div>

  <table class="meta-table">
    <tr>
      <th style="width:8%">타이틀</th><td style="width:28%" class="wrap"><strong>${escapeHtml(assessment.title)}</strong></td>
      <th style="width:8%">작업기간</th><td style="width:14%" class="nowrap">${escapeHtml(assessment.workPeriod)}</td>
      <th style="width:8%">작성일</th><td style="width:16%" class="nowrap">${escapeHtml(assessment.createdAt)}</td>
      <th style="width:8%">작성자</th><td style="width:10%" class="nowrap"><strong>${escapeHtml(assessment.author)}</strong></td>
    </tr>
  </table>

  <table class="main-table">
    <tr>
      <th rowspan="2" style="width:32px">NO</th>
      <th rowspan="2" style="width:76px">재해유형</th>
      <th rowspan="2" style="width:92px">장소</th>
      <th rowspan="2">제목(위험요인)</th>
      <th rowspan="2">현재안전보건조치</th>
      <th colspan="3" class="sub-th">조치 (전)</th>
      <th rowspan="2">개선대책</th>
      <th rowspan="2" style="width:76px">조치기한</th>
      <th rowspan="2" style="width:64px">담당자</th>
      <th colspan="3" class="sub-th">조치 (후)</th>
    </tr>
    <tr>
      <th class="sub-th" style="width:32px">빈도</th><th class="sub-th" style="width:32px">강도</th><th class="sub-th" style="width:32px">등급</th>
      <th class="sub-th" style="width:32px">빈도</th><th class="sub-th" style="width:32px">강도</th><th class="sub-th" style="width:32px">등급</th>
    </tr>
    ${rowsPage1}
  </table>

  <div class="page-break">
    <h2 style="background:#0A3244;color:#fff;text-align:center;padding:7px;margin:0 0 8px 0;font-size:14px;">위험성평가 점검</h2>
    <table>
      <tr>
        <th style="width:36px">NO</th><th>위험요인</th><th>조치사항</th><th style="width:80px">조치일</th>
        <th style="width:70px">담당자</th><th style="width:65px">조치상태</th><th style="width:165px">조치(전) 사진</th><th style="width:165px">조치(후) 사진</th>
      </tr>
      ${rowsPage2}
    </table>
  </div>
</body>
</html>`;
};

/* ============================================================================
 * 4. 공통 UI 서브 컴포넌트 (아이콘 안전 폴백, 헤더, 섹터바, 전자서명 패드, 자동높이 셀)
 * ========================================================================== */
// 모든 셀 내용을 스크롤/잘림 없이 화면과 인쇄 모두에서 전체 표시하는 자동 높이 텍스트 영역
const AutoResizeCellTextarea = ({ value, onChange, className = '', align = 'left', placeholder = '' }) => {
  const ref = useRef(null);

  const adjustHeight = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.max(el.scrollHeight, 24)}px`;
  };

  useEffect(() => {
    adjustHeight();
    window.addEventListener('resize', adjustHeight);
    return () => window.removeEventListener('resize', adjustHeight);
  }, [value]);

  const alignClass = align === 'center' ? 'text-center' : 'text-left';

  return (
    <div className="w-full">
      <textarea
        ref={ref}
        rows={1}
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          adjustHeight();
        }}
        className={`no-print w-full overflow-hidden resize-none bg-sky-50/30 focus:bg-white rounded px-1 py-0.5 leading-snug outline-none whitespace-pre-wrap break-words ${alignClass} ${className}`}
      />
      <div className={`print-only whitespace-pre-wrap break-words leading-snug ${alignClass} ${className}`}>
        {value || ''}
      </div>
    </div>
  );
};

const SafeBrandIcon = ({ src, sizeClass = 'w-9 h-9', roundedClass = 'rounded-xl', badgeCount = 0 }) => {
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const candidates = src ? [src, ...ICON_IMAGE_CANDIDATES] : ICON_IMAGE_CANDIDATES;

  useEffect(() => {
    setIdx(0);
    setFailed(false);
  }, [src]);

  const isSmall = sizeClass.includes('w-5') || sizeClass.includes('w-6');

  return (
    <div className="relative inline-flex shrink-0">
      {failed || idx >= candidates.length ? (
        <div
          className={`${sizeClass} ${roundedClass} bg-gradient-to-br from-red-600 to-rose-800 border-2 border-white/40 flex flex-col items-center justify-center text-white shadow-inner`}
        >
          <Shield className="w-4 h-4" />
          <span className="text-[8px] font-black leading-none mt-0.5">CSO</span>
        </div>
      ) : (
        <img
          src={candidates[idx]}
          alt="CSO 아이콘"
          onError={() => {
            if (idx + 1 < candidates.length) setIdx(idx + 1);
            else setFailed(true);
          }}
          className={`${sizeClass} ${roundedClass} object-cover border border-white/30 shadow`}
        />
      )}

      {/* 위험성평가 아이콘 오른쪽 상단 파랑색 동그라미 + 흰색 숫자 배지 */}
      {badgeCount > 0 && (
        <span
          className={`absolute -top-1.5 -right-1.5 rounded-full bg-[#2563EB] text-white font-black leading-none flex items-center justify-center shadow-md ring-2 ring-white z-20 ${
            isSmall
              ? 'min-w-[16px] h-[16px] px-1 text-[9px]'
              : 'min-w-[22px] h-[22px] px-1.5 text-[11px]'
          }`}
          aria-label={`청취조사표 등록 ${badgeCount}건`}
        >
          {badgeCount > 99 ? '99+' : badgeCount}
        </span>
      )}
    </div>
  );
};

// 홈화면 메인 메뉴 3D 아이콘 (이미지 미로드 시 기본 벡터 아이콘 자동 폴백)
const MenuTileIcon = ({ src, alt, fallbackIcon: FallbackIcon, iconBg }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div className={`w-16 h-16 rounded-2xl ${iconBg} text-white flex items-center justify-center shadow-md`}>
        <FallbackIcon className="w-7 h-7" />
      </div>
    );
  }

  return (
    <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-[#F3E7E4] border-2 border-white shadow-md overflow-hidden flex items-center justify-center shrink-0">
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};



const DarkHeader = ({
  title,
  subtitle,
  showHomeBtn,
  onGoHome,
  iconSrc,
  badgeCount = 0,
  rightAction = null,
}) => {
  const hasRight = Boolean(rightAction) || Boolean(showHomeBtn && onGoHome);
  return (
    <div className="bg-[#0A3244] text-white rounded-2xl px-4 py-3.5 mb-4 shadow-md text-center">
      <div className="flex items-center justify-between gap-2">
        {hasRight ? <div className="hidden sm:block sm:w-20 shrink-0" /> : null}
        <div className="flex-1 flex items-center justify-center gap-2 min-w-0">
          {iconSrc !== undefined && (
            <SafeBrandIcon src={iconSrc} sizeClass="w-9 h-9" badgeCount={badgeCount} />
          )}
          <h1 className="text-base sm:text-xl font-black tracking-tight truncate">
            {title}
          </h1>
        </div>
        {hasRight ? (
          <div className="shrink-0 flex items-center justify-end z-20">
            {rightAction ? (
              rightAction
            ) : (
              <button
                type="button"
                onClick={onGoHome}
                className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1 transition whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5" />
                <span>홈</span>
              </button>
            )}
          </div>
        ) : null}
      </div>
      {subtitle && (
        <p className="text-[11px] sm:text-xs text-sky-200 mt-1.5 leading-snug">
          {subtitle}
        </p>
      )}
    </div>
  );
};

const SectorQuickBar = ({ currentPage, onNavigate }) => {
  const sectors = [
    { id: 'menu', label: '홈화면', icon: Home, match: ['menu'] },
    { id: 'regulations', label: '1.실시규정', icon: FileText, match: ['regulations'] },
    {
      id: 'survey_connect',
      label: '2.청취조사표',
      icon: ClipboardList,
      match: ['survey_connect', 'survey_write', 'survey_select'],
    },
    { id: 'risk_register', label: '3.평가등록', icon: ClipboardCheck, match: ['risk_register'] },
    { id: 'risk_results', label: '4.결과보기', icon: BarChart3, match: ['risk_results', 'risk_detail'] },
    {
      id: 'print_select',
      label: '5.출력공유',
      icon: Printer,
      match: ['print_select', 'approval_line', 'print_share'],
    },
  ];
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-1.5 mb-3 no-print">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
        {sectors.map((sec) => {
          const Icon = sec.icon;
          const active = sec.match.includes(currentPage);
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => onNavigate(sec.id)}
              className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition ${
                active
                  ? 'bg-[#253BFF] text-white shadow-sm'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{sec.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// 마우스·터치 지원 전자서명 패드 모달 (1회 서명 등록 후 재사용)
const SignaturePadModal = ({ target, existingSignature, onClose, onSave }) => {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) * canvas.width) / rect.width,
      y: ((clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const startDraw = (e) => {
    if (e.cancelable) e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    setHasStroke(true);
  };

  const moveDraw = (e) => {
    if (!drawingRef.current) return;
    if (e.cancelable) e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-extrabold text-[#0A3244] flex items-center gap-1.5">
            <PenTool className="w-4 h-4 text-[#253BFF]" />
            <span>
              전자서명 등록 ({target.name} · {target.position})
            </span>
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600 mb-3">
          1회 서명을 등록해두면 앞으로 결재 시 별도 서명 없이 자동으로 재사용됩니다.
        </p>

        {existingSignature && (
          <div className="mb-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img
                src={existingSignature}
                alt="기존 등록 서명"
                className="h-10 max-w-[100px] object-contain bg-white rounded border border-emerald-200 px-1"
              />
              <span className="text-[11px] font-bold text-emerald-800">기존 등록 서명 보유중</span>
            </div>
            <button
              type="button"
              onClick={() => onSave(existingSignature)}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
            >
              기존 서명 사용
            </button>
          </div>
        )}

        <div className="border-2 border-dashed border-slate-400 rounded-xl bg-slate-50 overflow-hidden relative">
          <canvas
            ref={canvasRef}
            width={420}
            height={180}
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={moveDraw}
            onTouchEnd={endDraw}
            style={{ touchAction: 'none' }}
            className="w-full h-44 bg-white cursor-crosshair block"
          />
          {!hasStroke && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-slate-300 font-bold text-sm select-none">
              여기에 손가락 또는 마우스로 서명하세요
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 mt-3">
          <button
            type="button"
            onClick={clearCanvas}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-300"
          >
            지우기
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs"
            >
              취소
            </button>
            <button
              type="button"
              disabled={!hasStroke}
              onClick={() => {
                if (canvasRef.current && hasStroke) onSave(canvasRef.current.toDataURL('image/png'));
              }}
              className={`px-4 py-2 rounded-xl font-extrabold text-xs shadow transition ${
                hasStroke
                  ? 'bg-[#253BFF] hover:bg-[#1a2ee0] text-white'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
            >
              서명 저장 및 날인
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. 메인 애플리케이션 컴포넌트 (App)
 * ========================================================================== */
export default function App() {
  // QR/URL 외부 청취조사표 직행 모드 여부
  const [isPublicSurveyMode, setIsPublicSurveyMode] = useState(
    () => parseUrlSurveyParams().isSurveyMode
  );
  const [publicSurveySubmitted, setPublicSurveySubmitted] = useState(null);
  const [isSubmittingSurvey, setIsSubmittingSurvey] = useState(false);

  // 페이지 라우팅 상태 (QR 직행 접속 시 로그인 생략 후 청취조사표 작성 화면으로 진입)
  const [page, setPage] = useState(() =>
    parseUrlSurveyParams().isSurveyMode ? 'survey_write' : 'splash'
  );
  const [wideMode, setWideMode] = useState(false);

  // 오프닝 이미지 및 앱 아이콘 로딩 제어
  const [customOpeningImg, setCustomOpeningImg] = useState('');
  const [customIconImg, setCustomIconImg] = useState('');
  const [openingCandidateIdx, setOpeningCandidateIdx] = useState(0);
  const [openingImgFailed, setOpeningImgFailed] = useState(false);

  // 각 핸드폰 기기별 본인 정보 자동 불러오기 (QR 접속 시 지점만 파라미터 우선 적용)
  const [profile, setProfile] = useState(() => {
    const init = parseUrlSurveyParams();
    const saved = readDeviceProfile();
    if (init.isSurveyMode) {
      return {
        ...saved,
        branchCode: init.branchCode,
        branch: init.branchName,
      };
    }
    return saved;
  });

  // 본인 정보가 변경될 때마다 이 핸드폰에 자동 저장
  useEffect(() => {
    if (!isPublicSurveyMode) {
      writeDeviceProfile(profile);
    }
  }, [profile, isPublicSurveyMode]);

  // Firebase 실시간 동기화 상태
  const [authUser, setAuthUser] = useState(null);
  const [cloudStatus, setCloudStatus] = useState('connecting');
  const [cloudError, setCloudError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const seededRef = useRef({
    regulations: false,
    surveys: false,
    assessments: false,
    branchUsers: false,
    versionHistory: false,
  });
 const debounceTimersRef = useRef({});
  const deletedRegIdsRef = useRef(readLocalDeletedRegIds());
  const deletedSurveyIdsRef = useRef(readLocalDeletedSurveyIds());

  // 핵심 도메인 상태
  const [branchUsers, setBranchUsers] = useState(INITIAL_BRANCH_USERS);
  const [regulations, setRegulations] = useState(() => readLocalRegulations());
  const [surveys, setSurveys] = useState(() => {
    const deleted = readLocalDeletedSurveyIds();
    return INITIAL_SURVEYS.filter((s) => !deleted.has(String(s.id)));
  });
  const [assessments, setAssessments] = useState(INITIAL_ASSESSMENTS);
  const [versionHistory, setVersionHistory] = useState(INITIAL_VERSION_HISTORY);
  const [surveyShareUrl, setSurveyShareUrl] = useState(() => {
    const init = parseUrlSurveyParams();
    const saved = readDeviceProfile();
    return buildSurveyShareUrl(
      init.isSurveyMode ? init.branchCode : saved.branchCode,
      init.isSurveyMode ? init.branchName : saved.branch
    );
  });
  const [customShareUrlEdited, setCustomShareUrlEdited] = useState(false);
  const [savedSignatures, setSavedSignatures] = useState({});

  // 사용자현황 관리 상태
  const [userFilterBranch, setUserFilterBranch] = useState(
    () => readDeviceProfile().branchCode || '8203'
  );
  const [userSearch, setUserSearch] = useState('');
  const [editingUserModal, setEditingUserModal] = useState(null);

  // 버전업 히스토리 관리 모달 상태
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionFormOpen, setVersionFormOpen] = useState(false);
  const [editingVersionId, setEditingVersionId] = useState(null);
  const [versionForm, setVersionForm] = useState(() => ({
    version: '',
    date: formatToday(),
    title: '',
    author: readDeviceProfile().name || '김영덕',
    notesText: '',
  }));

  // 실시규정 상태 (Page 4)
  const [regYear, setRegYear] = useState(2026);
  const [selectedRegIds, setSelectedRegIds] = useState([]);
  const [showAddRegModal, setShowAddRegModal] = useState(false);
  const [regFileBusyId, setRegFileBusyId] = useState('');
  const [newRegForm, setNewRegForm] = useState({
    date: formatToday(),
    title: '',
    fileName: '',
    fileData: '',
    fileType: '',
    fileSize: 0,
  });

  // 청취조사표 상태 (Pages 6~8)
  const [surveyForm, setSurveyForm] = useState(() => {
    const saved = readDeviceProfile();
    return {
      location: '',
      content: '',
      title: '',
      hazardType: '',
      customHazardType: '',
      photo: '',
      author: parseUrlSurveyParams().isSurveyMode
        ? ''
        : `${saved.name} / ${saved.position}`,
      brand: '',
    };
  });
  const [selectedSurveyIds, setSelectedSurveyIds] = useState([]);
  const [aiLoadingField, setAiLoadingField] = useState('');

  // 지점 변경 시 청취조사표 공유 도메인 URL 자동 동기화
  useEffect(() => {
    if (!customShareUrlEdited) {
      setSurveyShareUrl(buildSurveyShareUrl(profile.branchCode, profile.branch));
    }
  }, [profile.branchCode, profile.branch, customShareUrlEdited]);

  // 위험성평가 등록 (Page 10)
  const [regDraft, setRegDraft] = useState({
    year: 2026,
    startMonth: 1,
    endMonth: 12,
    title: '2026년 12월 위험성평가',
    items: [
      {
        id: 'draft-1',
        hazardType: '전도(넘어짐)',
        customHazard: '',
        location: '2층 매장 통로',
        title: '매장 바닥 타일 들뜸으로 인한 보행자 전도 위험',
        currentMeasure: '주의 표지판 임시 설치',
        beforeFreq: 2,
        beforeSev: 2,
        beforePhoto: '',
        countermeasure: '들뜬 타일 전면 교체 및 평탄화 보수',
        dueDate: '2026-12-31',
        manager: '관리팀장',
        actionDate: '',
        afterFreq: 1,
        afterSev: 1,
        afterPhoto: '',
      },
    ],
  });

  // 결과보기 / 출력공유 / 결재선 상태 (Pages 12~15)
  const [filterYear, setFilterYear] = useState(2026);
  const [filterStartMonth, setFilterStartMonth] = useState(1);
  const [filterEndMonth, setFilterEndMonth] = useState(12);
  const [activeAssessmentId, setActiveAssessmentId] = useState(INITIAL_ASSESSMENTS[0].id);
  const [activeAssessmentId, setActiveAssessmentId] = useState(INITIAL_ASSESSMENTS[0].id);
  const [staffSearch, setStaffSearch] = useState('');
  const [draggingStaff, setDraggingStaff] = useState(null);
  const [selectedDraftItemIds, setSelectedDraftItemIds] = useState([]);
  const [approvalAlerts, setApprovalAlerts] = useState([]);
  const seenApprovalAlertIdsRef = useRef(new Set());
  
  // 모달 & 알림 상태
  const [toast, setToast] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [signaturePadTarget, setSignaturePadTarget] = useState(null);
  const [zoomPhoto, setZoomPhoto] = useState('');

  const showToast = (message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // 오프닝 화면 2.8초 후 자동 로그인 전환
  useEffect(() => {
    if (page !== 'splash') return;
    const t = setTimeout(() => setPage('login'), 2800);
    return () => clearTimeout(t);
  }, [page]);

 // 현재 지점 청취조사표 등록 건수 (전체 지점 합계를 원하면 surveys.length 만 사용)
  const branchSurveyCount = useMemo(() => {
    if (!Array.isArray(surveys)) return 0;
    return surveys.filter(
      (s) => !s.branchCode || s.branchCode === profile.branchCode
    ).length;
  }, [surveys, profile.branchCode]);

  const [notifPermission, setNotifPermission] = useState(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const swRegRef = useRef(null);
  const prevSurveyRef = useRef(null);

  // 1) 서비스 워커 등록 (아이폰·안드로이드 홈화면 아이콘 배지 필수)
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        swRegRef.current = reg;
      })
      .catch((err) => {
        console.warn("ServiceWorker 등록 실패:", err);
      });
  }, []);

  // 2) 홈화면 아이콘 오른쪽 상단 숫자 배지 적용 함수
  const applyHomeIconBadge = async (count) => {
    const safeCount = Math.max(0, Number(count) || 0);
    try {
      if (typeof navigator !== "undefined") {
        if (safeCount > 0 && typeof navigator.setAppBadge === "function") {
          await navigator.setAppBadge(safeCount);
        } else if (
          safeCount === 0 &&
          typeof navigator.clearAppBadge === "function"
        ) {
          await navigator.clearAppBadge();
        }
      }
      if (swRegRef.current?.active) {
        swRegRef.current.active.postMessage({
          type: "SET_BADGE",
          count: safeCount,
        });
      }
    } catch (err) {
      console.warn("아이콘 배지 적용 실패:", err);
    }
  };

  // 3) [알림켜기] 버튼 터치 시 권한 요청 및 배지 즉시 반영
  const handleEnableMobileBadge = async () => {
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      window.navigator?.standalone === true;

    if (typeof Notification === "undefined") {
      if (!isStandalone) {
        showToast(
          "사파리에서 [공유 → 홈 화면에 추가]로 설치한 앱에서 눌러주세요.",
          "error"
        );
      } else {
        showToast("현재 기기에서는 알림 배지를 지원하지 않습니다.", "info");
      }
      return;
    }

    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);

      if (result === "granted") {
        await applyHomeIconBadge(branchSurveyCount);

        if (swRegRef.current?.showNotification && branchSurveyCount > 0) {
          swRegRef.current
            .showNotification("위험성평가 알림 배지 켜짐", {
              body: `[${profile.branch}] 현재 청취조사표 ${branchSurveyCount}건이 등록되어 있습니다.`,
              icon: "/icon-192.png",
              badge: "/icon-192.png",
              tag: "survey-badge-alert",
            })
            .catch(() => {});
        }

        showToast(
          `알림 허용 완료! 홈화면 아이콘에 ${branchSurveyCount}건이 표시됩니다.`,
          "success"
        );
      } else {
        showToast(
          "알림이 거부되었습니다. 아이폰 [설정 → 알림 → 위험성평가]에서 허용해주세요.",
          "error"
        );
      }
    } catch {
      showToast("알림 권한 요청 중 오류가 발생했습니다.", "error");
    }
  };

  // 4) 청취조사표 건수 변경 시 홈화면 아이콘 배지·신규 알림·파비콘 실시간 동기화
  useEffect(() => {
    if (notifPermission === "granted") {
          if (
        prevSurveyRef.current &&
        prevSurveyRef.current.branch === profile.branchCode &&
        branchSurveyCount > prevSurveyRef.current.count &&
        swRegRef.current?.showNotification
      ) {
        swRegRef.current
          .showNotification("새 청취조사표 접수", {
            body: `[${profile.branch}] 청취조사표가 새로 등록되었습니다. (총 ${branchSurveyCount}건)`,
            icon: "/icon-192.png",
            badge: "/icon-192.png",
            tag: "survey-badge-alert",
          })
          .catch(() => {});
      }
    }
    prevSurveyRef.current = {
      branch: profile.branchCode,
      count: branchSurveyCount,
    };

    try {
      document.title =
        branchSurveyCount > 0
          ? `(${branchSurveyCount}) 위험성평가 안전관리`
          : "위험성평가 안전관리";

      const baseSrc = customIconImg || "/icon-192.png";
      let link = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      if (branchSurveyCount <= 0) {
        link.href = baseSrc;
        return;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 192;
        canvas.height = 192;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 192, 192);

        const label = branchSurveyCount > 99 ? "99+" : String(branchSurveyCount);
        const radius = label.length >= 3 ? 52 : 46;
        const cx = 192 - radius - 4;
        const cy = radius + 4;

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#2563EB";
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 ${label.length >= 3 ? 42 : 54}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, cx, cy + 3);

        link.href = canvas.toDataURL("image/png");
      };
      img.onerror = () => {
        link.href = baseSrc;
      };
      img.src = baseSrc;
    } catch {
      // ignore
    }
  }, [branchSurveyCount, notifPermission, customIconImg, profile.branchCode, profile.branch]);
  /* ---------------- Firebase 클라우드 헬퍼 ---------------- */
  const syncDocToCloud = async (colName, docId, data) => {
    if (!db || !docId) return false;
    let activeUser = authUser || auth?.currentUser;
    if (!activeUser && auth) {
      try {
        const cred = await signInAnonymously(auth);
        activeUser = cred.user;
        setAuthUser(cred.user);
      } catch (authErr) {
        console.warn('Firestore 저장 전 익명 인증 실패:', authErr);
        return false;
      }
    }
    if (!activeUser) return false;
    try {
      const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', colName, String(docId));
      await setDoc(ref, { ...data, id: String(docId), updatedAt: formatNowDateTime() }, { merge: true });
      setLastSyncedAt(formatNowDateTime());
      return true;
    } catch (err) {
      console.warn(`Firestore 저장 실패 (${colName}/${docId}):`, err);
      return false;
    }
  };

const deleteDocFromCloud = async (colName, docId) => {
    if (!db || !docId) return false;
    let activeUser = authUser || auth?.currentUser;
    if (!activeUser && auth) {
      try {
        const cred = await signInAnonymously(auth);
        activeUser = cred.user;
        setAuthUser(cred.user);
      } catch {
        return false;
      }
    }
    if (!activeUser) return false;
    try {
      const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', colName, String(docId));
      await deleteDoc(ref);
      setLastSyncedAt(formatNowDateTime());
      return true;
    } catch (err) {
      console.warn(`Firestore 삭제 실패 (${colName}/${docId}):`, err);
      return false;
    }
  };

  // 청취조사표 영구 삭제 처리 (소프트 삭제 + 삭제 ID 이중 기록 + 원본 삭제 병행)
  const softDeleteSurveysInCloud = async (idsToDelete) => {
    const cleanIds = idsToDelete.map(String);
    cleanIds.forEach((id) => deletedSurveyIdsRef.current.add(id));
    writeLocalDeletedSurveyIds(deletedSurveyIdsRef.current);

    if (!db) return;
    let activeUser = authUser || auth?.currentUser;
    if (!activeUser && auth) {
      try {
        const cred = await signInAnonymously(auth);
        activeUser = cred.user;
        setAuthUser(cred.user);
      } catch {
        return;
      }
    }
    if (!activeUser) return;

    try {
      await markCollectionSeeded('surveysSeeded');
      await setDoc(
        doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'deleted_surveys'),
        {
          ids: Array.from(deletedSurveyIdsRef.current),
          updatedAt: formatNowDateTime(),
        },
        { merge: true }
      );

      await Promise.all(
        cleanIds.map(async (docId) => {
          try {
            await setDoc(
              doc(db, 'artifacts', APP_ID, 'public', 'data', 'surveys', docId),
              {
                id: docId,
                isDeleted: true,
                deletedAt: formatNowDateTime(),
              },
              { merge: true }
            );
          } catch {
            // ignore
          }
          await deleteDocFromCloud('surveys', docId);
        })
      );
      setLastSyncedAt(formatNowDateTime());
    } catch (err) {
      console.warn('Firestore 청취조사표 영구 삭제 동기화 실패:', err);
    }
  };  

  // 실시규정 영구 삭제 처리 (소프트 삭제 + 삭제 ID 이중 기록으로 복원 원천 차단)
  const softDeleteRegulationsInCloud = async (idsToDelete) => {
    const cleanIds = idsToDelete.map(String);
    cleanIds.forEach((id) => {
      deletedRegIdsRef.current.add(id);
      idbDeleteRegFile(id);
    });
    writeLocalDeletedRegIds(deletedRegIdsRef.current);

    if (!db || !authUser) return;
    try {
      await markCollectionSeeded('regulationsSeeded');
      const deletedDocRef = doc(
        db,
        'artifacts',
        APP_ID,
        'public',
        'data',
        'settings',
        'deleted_regulations'
      );
      await setDoc(
        deletedDocRef,
        {
          ids: Array.from(deletedRegIdsRef.current),
          updatedAt: formatNowDateTime(),
        },
        { merge: true }
      );

      await Promise.all(
        cleanIds.map((docId) =>
          setDoc(
            doc(db, 'artifacts', APP_ID, 'public', 'data', 'regulations', docId),
            {
              id: docId,
              isDeleted: true,
              deletedAt: formatNowDateTime(),
              fileData: '',
              hasFileChunks: false,
              chunkCount: 0,
            },
            { merge: true }
          )
        )
      );
      setLastSyncedAt(formatNowDateTime());
    } catch (err) {
      console.warn('Firestore 실시규정 영구 삭제 동기화 실패:', err);
    }
  };

  // 실시규정 원본 파일(PPT, PDF, JPG, PNG) 분할 저장 (IndexedDB + Firestore 청크)
  const saveRegulationRecordWithFile = async (regRecord, rawFileData = '') => {
    const hasBinary = Boolean(rawFileData);
    let chunkCount = 0;
    let inlineData = '';
    let hasFileChunks = false;

    if (hasBinary) {
      await idbSaveRegFile(regRecord.id, rawFileData);
      if (rawFileData.length <= FIRESTORE_CHUNK_SIZE) {
        inlineData = rawFileData;
      } else {
        hasFileChunks = true;
        chunkCount = Math.ceil(rawFileData.length / FIRESTORE_CHUNK_SIZE);
      }
    }

    const localRecord = {
      ...regRecord,
      isDeleted: false,
      fileData: rawFileData,
      hasFileChunks,
      chunkCount,
    };

    const cloudRecord = {
      ...regRecord,
      isDeleted: false,
      fileData: inlineData,
      hasFileChunks,
      chunkCount,
    };

    seededRef.current.regulations = true;
    markCollectionSeeded('regulationsSeeded');
    setRegulations((prev) => {
      const exists = prev.some((item) => item.id === localRecord.id);
      const next = exists
        ? prev.map((item) => (item.id === localRecord.id ? localRecord : item))
        : [localRecord, ...prev];
      writeLocalRegulations(next);
      return next;
    });

    if (db && authUser) {
      try {
        if (hasFileChunks && chunkCount > 0) {
          const uploadJobs = [];
          for (let i = 0; i < chunkCount; i += 1) {
            const slice = rawFileData.slice(
              i * FIRESTORE_CHUNK_SIZE,
              (i + 1) * FIRESTORE_CHUNK_SIZE
            );
            uploadJobs.push(
              setDoc(
                doc(
                  db,
                  'artifacts',
                  APP_ID,
                  'public',
                  'data',
                  'regulation_file_chunks',
                  `${regRecord.id}_chunk_${i}`
                ),
                {
                  regId: regRecord.id,
                  index: i,
                  data: slice,
                  updatedAt: formatNowDateTime(),
                }
              )
            );
          }
          await Promise.all(uploadJobs);
        }
        await syncDocToCloud('regulations', cloudRecord.id, cloudRecord);
      } catch (err) {
        console.warn('실시규정 파일 클라우드 청크 업로드 실패:', err);
      }
    }
  };

  // 실시규정 원본 파일 불러오기 (메모리 -> IndexedDB -> Firestore 청크 복원)
  const resolveRegulationFileData = async (reg) => {
    if (reg.fileData) return reg.fileData;
    const cached = await idbLoadRegFile(reg.id);
    if (cached) return cached;

    if (reg.hasFileChunks && reg.chunkCount > 0 && db && authUser) {
      const snaps = await Promise.all(
        Array.from({ length: reg.chunkCount }, (_, i) =>
          getDoc(
            doc(
              db,
              'artifacts',
              APP_ID,
              'public',
              'data',
              'regulation_file_chunks',
              `${reg.id}_chunk_${i}`
            )
          )
        )
      );
      const chunks = snaps.map((s) => (s.exists() ? s.data()?.data || '' : ''));
      if (chunks.every(Boolean)) {
        const joined = chunks.join('');
        await idbSaveRegFile(reg.id, joined);
        return joined;
      }
    }
    return '';
  };

  const markCollectionSeeded = async (flagKey) => {
    if (!db || !authUser) return;
    try {
      const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'seed_flags');
      await setDoc(ref, { [flagKey]: true, updatedAt: formatNowDateTime() }, { merge: true });
    } catch {
      // ignore
    }
  };

  const debouncedSyncDocToCloud = (colName, docId, data, delay = 350) => {
    const key = `${colName}:${docId}`;
    if (debounceTimersRef.current[key]) clearTimeout(debounceTimersRef.current[key]);
    debounceTimersRef.current[key] = setTimeout(() => {
      syncDocToCloud(colName, docId, data);
    }, delay);
  };

  // 1단계: Firebase 익명 인증
  useEffect(() => {
    if (!auth) {
      setCloudStatus('offline');
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setAuthUser(user);
        setCloudStatus('connected');
      } else {
        signInAnonymously(auth).catch((err) => {
          console.warn('Firebase 익명 인증 실패:', err);
          setCloudStatus('offline');
          setCloudError('익명 로그인 설정 확인 필요 (로컬 모드로 동작중)');
        });
      }
    });
    return () => unsub();
  }, []);

  // 2단계: 인증 후 실시간 컬렉션 구독
  useEffect(() => {
    if (!db || !authUser) return;
    let active = true;
    const unsubs = [];

    const onSubError = (label) => (err) => {
      console.warn(`실시간 구독 오류 (${label}):`, err);
      setCloudStatus('offline');
      setCloudError(`${label} 권한 확인 필요 (로컬 모드로 동작중)`);
    };

    const start = async () => {
      try {
        const [flagSnap, deletedRegSnap] = await Promise.all([
          getDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'seed_flags')),
          getDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'deleted_regulations')),
        ]);
        if (flagSnap.exists()) {
          const f = flagSnap.data() || {};
          if (f.regulationsSeeded) seededRef.current.regulations = true;
          if (f.surveysSeeded) seededRef.current.surveys = true;
          if (f.assessmentsSeeded) seededRef.current.assessments = true;
          if (f.branchUsersSeeded) seededRef.current.branchUsers = true;
          if (f.versionHistorySeeded) seededRef.current.versionHistory = true;
        }
        if (deletedRegSnap.exists()) {
          const remoteIds = deletedRegSnap.data()?.ids || [];
          remoteIds.forEach((id) => deletedRegIdsRef.current.add(String(id)));
          if (remoteIds.length > 0) {
            seededRef.current.regulations = true;
            writeLocalDeletedRegIds(deletedRegIdsRef.current);
          }
        }
      } catch {
        // ignore
      }
      if (!active) return;

      // (0) 실시규정 영구 삭제 ID 목록 실시간 동기화
      unsubs.push(
        onSnapshot(
          doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'deleted_regulations'),
          (snap) => {
            if (!snap.exists()) return;
            const remoteIds = snap.data()?.ids || [];
            if (remoteIds.length === 0) return;
            remoteIds.forEach((id) => deletedRegIdsRef.current.add(String(id)));
            seededRef.current.regulations = true;
            writeLocalDeletedRegIds(deletedRegIdsRef.current);
            setRegulations((prev) => {
              const next = prev.filter(
                (r) => !r.isDeleted && !deletedRegIdsRef.current.has(String(r.id))
              );
              writeLocalRegulations(next);
              return next;
            });
          },
          onSubError('삭제이력')
        )
      );

      // (1) 실시규정 (삭제 시 재출현 원천 차단)
      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'regulations'),
          (snap) => {
            setCloudStatus('connected');
            setLastSyncedAt(formatNowDateTime());
            const localInitialized =
              typeof localStorage !== 'undefined' &&
              localStorage.getItem(REG_INITIALIZED_KEY) === '1';

            if (snap.empty) {
              if (
                !seededRef.current.regulations &&
                !localInitialized &&
                deletedRegIdsRef.current.size === 0
              ) {
                seededRef.current.regulations = true;
                markCollectionSeeded('regulationsSeeded');
                INITIAL_REGULATIONS.forEach((it) =>
                  syncDocToCloud('regulations', it.id, { ...it, isDeleted: false })
                );
              } else {
                seededRef.current.regulations = true;
                setRegulations([]);
                writeLocalRegulations([]);
              }
              return;
            }
            if (!seededRef.current.regulations) {
              seededRef.current.regulations = true;
              markCollectionSeeded('regulationsSeeded');
            }
            setRegulations((prev) => {
              const prevMap = new Map(prev.map((item) => [String(item.id), item]));
              const nextRegs = snap.docs
                .map((d) => {
                  const remote = { ...d.data(), id: d.id };
                  const old = prevMap.get(String(d.id));
                  // 청크 저장된 파일의 경우 이미 메모리에 보유한 본문을 유지
                  if (!remote.fileData && old?.fileData && old.fileName === remote.fileName) {
                    return { ...remote, fileData: old.fileData };
                  }
                  return remote;
                })
                .filter((r) => !r.isDeleted && !deletedRegIdsRef.current.has(String(r.id)))
                .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
              writeLocalRegulations(nextRegs);
              return nextRegs;
            });
          },
          onSubError('실시규정')
        )
      );

     // (2) 청취조사표 삭제 이력 + 청취조사표 실시간 동기화 (복원 원천 차단)
      unsubs.push(
        onSnapshot(
          doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'deleted_surveys'),
          (snap) => {
            if (!snap.exists()) return;
            const remoteIds = snap.data()?.ids || [];
            if (remoteIds.length === 0) return;
            remoteIds.forEach((id) => deletedSurveyIdsRef.current.add(String(id)));
            seededRef.current.surveys = true;
            writeLocalDeletedSurveyIds(deletedSurveyIdsRef.current);
            setSurveys((prev) =>
              prev.filter((s) => !s.isDeleted && !deletedSurveyIdsRef.current.has(String(s.id)))
            );
          },
          onSubError('청취조사표삭제이력')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'surveys'),
          (snap) => {
            const localSurveyInitialized =
              typeof localStorage !== 'undefined' &&
              localStorage.getItem(SURVEY_INITIALIZED_KEY) === '1';

            if (snap.empty) {
              if (
                !seededRef.current.surveys &&
                !localSurveyInitialized &&
                deletedSurveyIdsRef.current.size === 0
              ) {
                seededRef.current.surveys = true;
                markCollectionSeeded('surveysSeeded');
                INITIAL_SURVEYS.forEach((it) =>
                  syncDocToCloud('surveys', it.id, { ...it, isDeleted: false })
                );
              } else {
                seededRef.current.surveys = true;
                setSurveys([]);
              }
              return;
            }
            if (!seededRef.current.surveys) {
              seededRef.current.surveys = true;
              markCollectionSeeded('surveysSeeded');
            }
            setSurveys(
              snap.docs
                .map((d) => ({ ...d.data(), id: d.id }))
                .filter((s) => !s.isDeleted && !deletedSurveyIdsRef.current.has(String(s.id)))
                .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
            );
          },
          onSubError('청취조사표')
        )
      );

      // (3) 위험성평가 문서
      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'assessments'),
          (snap) => {
            if (snap.empty) {
              if (!seededRef.current.assessments) {
                seededRef.current.assessments = true;
                markCollectionSeeded('assessmentsSeeded');
                INITIAL_ASSESSMENTS.forEach((it) => syncDocToCloud('assessments', it.id, it));
              } else {
                setAssessments([]);
              }
              return;
            }
            if (!seededRef.current.assessments) {
              seededRef.current.assessments = true;
              markCollectionSeeded('assessmentsSeeded');
            }
            setAssessments(
              snap.docs
                .map((d) => ({ ...d.data(), id: d.id }))
                .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
            );
          },
          onSubError('위험성평가')
        )
      );

      // (4) 지점별 사용자현황
      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'branchUsers'),
          (snap) => {
            if (snap.empty) {
              if (!seededRef.current.branchUsers) {
                seededRef.current.branchUsers = true;
                markCollectionSeeded('branchUsersSeeded');
                INITIAL_BRANCH_USERS.forEach((it) => syncDocToCloud('branchUsers', it.id, it));
              } else {
                setBranchUsers([]);
              }
              return;
            }
            if (!seededRef.current.branchUsers) {
              seededRef.current.branchUsers = true;
              markCollectionSeeded('branchUsersSeeded');
            }
            setBranchUsers(
              snap.docs
                .map((d) => ({ ...d.data(), id: d.id }))
                .sort(
                  (a, b) =>
                    String(a.branchCode || '').localeCompare(String(b.branchCode || '')) ||
                    String(a.id || '').localeCompare(String(b.id || ''))
                )
            );
          },
          onSubError('사용자현황')
        )
      );

      // (5) 버전업 히스토리
      // (5) 버전업 히스토리 (새 릴리즈 · GitHub 커밋 자동 감지 및 클라우드 반영)
      const autoSyncedVerIds = new Set();
      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'versionHistory'),
          (snap) => {
            const gitSha =
              (typeof process !== 'undefined' && process.env?.REACT_APP_VERCEL_GIT_COMMIT_SHA) || '';
            const gitMsg =
              (typeof process !== 'undefined' && process.env?.REACT_APP_VERCEL_GIT_COMMIT_MESSAGE) || '';

            if (snap.empty) {
              if (!seededRef.current.versionHistory) {
                seededRef.current.versionHistory = true;
                markCollectionSeeded('versionHistorySeeded');
                INITIAL_VERSION_HISTORY.forEach((it, idx) =>
                  syncDocToCloud('versionHistory', it.id, {
                    ...it,
                    ...(idx === 0 && gitSha ? { commitSha: gitSha } : {}),
                  })
                );
              } else {
                setVersionHistory([]);
              }
              return;
            }
            if (!seededRef.current.versionHistory) {
              seededRef.current.versionHistory = true;
              markCollectionSeeded('versionHistorySeeded');
            }

            const docs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            const sorted = [...docs].sort((a, b) => {
              const vCmp = compareSemVer(b.version, a.version);
              if (vCmp !== 0) return vCmp;
              return String(b.date || '').localeCompare(String(a.date || ''));
            });
            setVersionHistory(sorted);

            const remoteIds = new Set(docs.map((d) => String(d.id)));
            const remoteMaxVer = sorted[0]?.version || 'V0.0.0';

            // 1) 코드(INITIAL_VERSION_HISTORY)에 새 버전이 추가되면 클라우드에 자동 등록
            const newerBuiltins = INITIAL_VERSION_HISTORY.filter(
              (v) =>
                !remoteIds.has(String(v.id)) &&
                !autoSyncedVerIds.has(String(v.id)) &&
                compareSemVer(v.version, remoteMaxVer) > 0
            );
            if (newerBuiltins.length > 0) {
              newerBuiltins.forEach((v, idx) => {
                autoSyncedVerIds.add(String(v.id));
                syncDocToCloud('versionHistory', v.id, {
                  ...v,
                  ...(idx === 0 && gitSha ? { commitSha: gitSha } : {}),
                });
              });
              return;
            }

            // 2) GitHub 커밋만으로 배포 시 끝자리 버전(+0.0.1)과 커밋 메시지 자동 기록
            if (gitSha) {
              const gitDocId = `ver-git-${gitSha.slice(0, 7)}`;
              const alreadyRecorded =
                remoteIds.has(gitDocId) ||
                autoSyncedVerIds.has(gitDocId) ||
                docs.some((d) => d.commitSha === gitSha);

              if (!alreadyRecorded) {
                autoSyncedVerIds.add(gitDocId);
                const nextAutoVer = bumpPatchVersion(remoteMaxVer);
                const firstLine = String(gitMsg).split('\n')[0].trim();
                const autoTitle =
                  firstLine && !/^update\s+app\.tsx$/i.test(firstLine)
                    ? firstLine
                    : '시스템 기능 개선 및 오류 수정 (자동 배포)';
                syncDocToCloud('versionHistory', gitDocId, {
                  id: gitDocId,
                  version: nextAutoVer,
                  date: formatToday(),
                  title: autoTitle,
                  author: '자동배포(GitHub)',
                  commitSha: gitSha,
                  notes: [
                    firstLine ? `변경 내역: ${firstLine}` : '최신 코드 자동 빌드 및 배포 반영',
                    `배포 커밋 ID: ${gitSha.slice(0, 7)}`,
                  ],
                });
              }
            }
          },
          onSubError('버전히스토리')
        )
      );

      // (6) 공유 URL 설정 (커스텀 도메인 주소가 저장된 경우에만 반영)
      unsubs.push(
        onSnapshot(
          doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'shared_config'),
          (snap) => {
            const remoteUrl = snap.data()?.surveyShareUrl;
            if (snap.exists() && remoteUrl && remoteUrl.startsWith('http')) {
              setSurveyShareUrl(remoteUrl);
              setCustomShareUrlEdited(true);
            }
          },
          onSubError('공유설정')
        )
      );

     // (7) 결재자별 등록 전자서명
      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'signatures'),
          (snap) => {
            const map = {};
            snap.docs.forEach((d) => {
              const data = d.data();
              if (data?.signatureImg) map[d.id] = data.signatureImg;
            });
            setSavedSignatures(map);
          },
          onSubError('전자서명')
        )
      );

      // (8) 결재요청 실시간 알람 구독
      unsubs.push(
        onSnapshot(
          collection(db, 'artifacts', APP_ID, 'public', 'data', 'approvalRequests'),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ ...d.data(), id: d.id }))
              .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            setApprovalAlerts(list);
          },
          onSubError('결재요청알람')
        )
      );
    };

    start();
    return () => {
      active = false;
      unsubs.forEach((u) => {
        try {
          u();
        } catch {
          // ignore
        }
      });
    };
  }, [authUser]);

  /* ---------------- 파생 데이터 ---------------- */
  const sortedVersions = useMemo(() => {
    return [...versionHistory].sort((a, b) => {
      const vCmp = String(b.version || '').localeCompare(String(a.version || ''), undefined, {
        numeric: true,
      });
      if (vCmp !== 0) return vCmp;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
  }, [versionHistory]);

  const latestVersion = sortedVersions[0] || {
    version: 'V1.0.0',
    date: formatToday(),
    title: '초기 버전',
    notes: [],
  };

  const currentBranchUsers = useMemo(
    () => branchUsers.filter((u) => u.branchCode === profile.branchCode),
    [branchUsers, profile.branchCode]
  );

  const filteredBranchUsers = useMemo(() => {
    return branchUsers.filter((u) => {
      const matchBranch = userFilterBranch === 'ALL' || u.branchCode === userFilterBranch;
      const q = userSearch.trim().toLowerCase();
      const matchQ =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.branchCode.includes(q) ||
        u.branchName.toLowerCase().includes(q) ||
        u.dept.toLowerCase().includes(q) ||
        u.position.toLowerCase().includes(q);
      return matchBranch && matchQ;
    });
  }, [branchUsers, userFilterBranch, userSearch]);

  const filteredRegulations = useMemo(
    () => regulations.filter((r) => Number(r.year) === Number(regYear)),
    [regulations, regYear]
  );

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      if (Number(a.year) !== Number(filterYear)) return false;
      const aStart = Number(a.startMonth || 1);
      const aEnd = Number(a.endMonth || 12);
      return aEnd >= Number(filterStartMonth) && aStart <= Number(filterEndMonth);
    });
  }, [assessments, filterYear, filterStartMonth, filterEndMonth]);

  const activeAssessment = useMemo(
    () => assessments.find((a) => a.id === activeAssessmentId) || assessments[0] || null,
    [assessments, activeAssessmentId]
  );
// 현재 접속자(결재자) 앞으로 도착한 미결재·미확인 결재요청 알람 필터링
  const myPendingApprovalAlerts = useMemo(() => {
    const myName = String(profile.name || '').trim();
    if (!myName) return [];
    return approvalAlerts.filter((req) => {
      if (req.branchCode && req.branchCode !== profile.branchCode) return false;
      const targets = Array.isArray(req.targetApprovers) ? req.targetApprovers : [];
      const isMyTarget = targets.some((t) => String(t.name || '').trim() === myName);
      if (!isMyTarget) return false;
      const readBy = Array.isArray(req.readBy) ? req.readBy : [];
      if (readBy.includes(myName)) return false;

      // 이미 서명을 완료한 문서라면 알람 자동 숨김
      const linked = assessments.find((a) => a.id === req.assessmentId);
      if (linked) {
        const myApprover = (linked.approvers || []).find(
          (ap) => String(ap.name || '').trim() === myName
        );
        if (myApprover?.signed) return false;
      }
      return true;
    });
  }, [approvalAlerts, assessments, profile.name, profile.branchCode]);

  // 결재자 기기에서 새 결재요청 수신 시 실시간 토스트·진동·모바일 푸시 알림 및 아이콘 배지 반영
  useEffect(() => {
    if (isPublicSurveyMode) return;
    const totalBadge = branchSurveyCount + myPendingApprovalAlerts.length;
    if (notifPermission === 'granted') {
      applyHomeIconBadge(totalBadge);
    }

    myPendingApprovalAlerts.forEach((req) => {
      if (seenApprovalAlertIdsRef.current.has(req.id)) return;
      seenApprovalAlertIdsRef.current.add(req.id);

      showToast(
        `🔔 [결재요청] ${req.requesterName}님이 "${req.assessmentTitle}" 결재를 요청했습니다.`,
        'info'
      );
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([200, 100, 200]);
      }
      if (notifPermission === 'granted' && swRegRef.current?.showNotification) {
        swRegRef.current
          .showNotification('위험성평가 결재요청 도착', {
            body: `[${req.branchName}] ${req.requesterName}(${req.requesterPosition})님이 "${req.assessmentTitle}" 결재를 요청했습니다.`,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: `approval-req-${req.assessmentId}`,
          })
          .catch(() => {});
      }
    });
  }, [myPendingApprovalAlerts, branchSurveyCount, notifPermission, isPublicSurveyMode]);

  // [기능 1] 위험성평가(등록) 체크 항목 선택 삭제
  const handleDeleteSelectedDraftItems = () => {
    if (selectedDraftItemIds.length === 0) {
      showToast('삭제할 행을 체크박스로 선택해주세요.', 'error');
      return;
    }
    const idsToDelete = [...selectedDraftItemIds];
    setConfirmModal({
      title: '등록 항목 선택 삭제',
      message: `선택한 ${idsToDelete.length}건의 위험요인 행을 삭제하시겠습니까?`,
      onConfirm: () => {
        const idSet = new Set(idsToDelete);
        setRegDraft((prev) => ({
          ...prev,
          items: prev.items.filter((it) => !idSet.has(it.id)),
        }));
        setSelectedDraftItemIds([]);
        setConfirmModal(null);
        showToast(`선택한 ${idsToDelete.length}개 행이 삭제되었습니다.`, 'success');
      },
    });
  };

  // [기능 2 & 3] 위험성평가(결과) / 선택하기 문서 선택 삭제
  const handleDeleteSelectedAssessment = () => {
    if (!activeAssessment) {
      showToast('삭제할 위험성평가 문서를 먼저 선택(V)해주세요.', 'error');
      return;
    }
    const target = activeAssessment;
    setConfirmModal({
      title: '위험성평가 문서 삭제',
      message: `"${target.title}" 문서를 영구 삭제하시겠습니까?`,
      onConfirm: async () => {
        seededRef.current.assessments = true;
        await markCollectionSeeded('assessmentsSeeded');
        const remaining = assessments.filter((a) => a.id !== target.id);
        setAssessments(remaining);
        setActiveAssessmentId(remaining[0]?.id || '');
        setConfirmModal(null);
        await deleteDocFromCloud('assessments', target.id);
        showToast(`"${target.title}" 문서가 삭제되었습니다.`, 'success');
      },
    });
  };

  // [기능 4] 인쇄/공유 화면에서 결재자에게 결재요청 알람 발송
  const handleRequestApproval = async () => {
    if (!activeAssessment) {
      showToast('결재요청할 문서를 선택해주세요.', 'error');
      return;
    }
    const approvers = activeAssessment.approvers || [];
    if (approvers.length === 0) {
      showToast('지정된 결재자가 없습니다. 먼저 결재선을 지정해주세요.', 'error');
      setPage('approval_line');
      return;
    }
    const pendingApprovers = approvers.filter((ap) => !ap.signed);
    if (pendingApprovers.length === 0) {
      showToast('모든 결재자의 결재가 이미 완료되었습니다.', 'info');
      return;
    }

    const reqId = `apreq-${activeAssessment.id}-${Date.now()}`;
    const reqPayload = {
      id: reqId,
      assessmentId: activeAssessment.id,
      assessmentTitle: activeAssessment.title,
      branchCode: activeAssessment.branchCode || profile.branchCode,
      branchName: activeAssessment.branchName || profile.branch,
      requesterName: profile.name,
      requesterPosition: profile.position,
      targetApprovers: pendingApprovers.map((ap) => ({
        id: ap.id,
        name: ap.name,
        position: ap.position,
      })),
      createdAt: formatNowDateTime(),
      readBy: [],
    };

    const ok = await syncDocToCloud('approvalRequests', reqId, reqPayload);
    const names = pendingApprovers.map((ap) => `${ap.name}(${ap.position})`).join(', ');
    showToast(
      ok
        ? `🔔 ${names}님께 결재요청 알람을 보냈습니다.`
        : '결재요청 저장에 실패했습니다. 네트워크 상태를 확인해주세요.',
      ok ? 'success' : 'error'
    );
  };

  // 결재요청 알람 확인(읽음 처리)
  const handleMarkApprovalAlertRead = async (req) => {
    const myName = String(profile.name || '').trim();
    if (!myName || !req?.id) return;
    const nextReadBy = Array.from(new Set([...(req.readBy || []), myName]));
    setApprovalAlerts((prev) =>
      prev.map((a) => (a.id === req.id ? { ...a, readBy: nextReadBy } : a))
    );
    await syncDocToCloud('approvalRequests', req.id, { readBy: nextReadBy });
  };

  /* ---------------- 비즈니스 액션 핸들러 ---------------- */
  /* ---------------- 비즈니스 액션 핸들러 ---------------- */
  const handleBranchCodeChange = (val) => {
    const clean = val.replace(/\s+/g, '');
    const found = BRANCHES.find((b) => b.code === clean);
    setProfile((prev) => ({
      ...prev,
      branchCode: clean,
      branch: found ? found.name : prev.branch,
    }));
    if (found) setUserFilterBranch(found.code);
  };

  const handleBranchNameSelect = (code) => {
    const found = BRANCHES.find((b) => b.code === code);
    if (!found) return;
    setProfile((prev) => ({ ...prev, branchCode: found.code, branch: found.name }));
    setUserFilterBranch(found.code);
  };

  // 버전업 히스토리 저장 / 삭제
  const openAddVersionForm = () => {
    const match = String(latestVersion.version || 'V1.0.0').match(/^V?(\d+)\.(\d+)\.(\d+)/i);
    const nextVer = match ? `V${match[1]}.${Number(match[2]) + 1}.0` : 'V1.5.0';
    setEditingVersionId(null);
    setVersionForm({
      version: nextVer,
      date: formatToday(),
      title: '',
      author: profile.name || '김영덕',
      notesText: '',
    });
    setVersionFormOpen(true);
  };

  const openEditVersionForm = (ver) => {
    setEditingVersionId(ver.id);
    setVersionForm({
      version: ver.version || '',
      date: ver.date || formatToday(),
      title: ver.title || '',
      author: ver.author || profile.name,
      notesText: (ver.notes || []).join('\n'),
    });
    setVersionFormOpen(true);
  };

  const handleSaveVersion = () => {
    if (!versionForm.version.trim() || !versionForm.title.trim()) {
      showToast('버전명(예: V1.5.0)과 제목을 입력해주세요.', 'error');
      return;
    }
    const notes = versionForm.notesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const record = {
      id: editingVersionId || `ver-${Date.now()}`,
      version: versionForm.version.trim().toUpperCase().startsWith('V')
        ? versionForm.version.trim().toUpperCase()
        : `V${versionForm.version.trim()}`,
      date: versionForm.date || formatToday(),
      title: versionForm.title.trim(),
      author: versionForm.author.trim() || profile.name,
      notes: notes.length > 0 ? notes : [versionForm.title.trim()],
    };
    seededRef.current.versionHistory = true;
    markCollectionSeeded('versionHistorySeeded');
    setVersionHistory((prev) =>
      editingVersionId ? prev.map((v) => (v.id === editingVersionId ? record : v)) : [record, ...prev]
    );
    syncDocToCloud('versionHistory', record.id, record);
    setVersionFormOpen(false);
    setEditingVersionId(null);
    showToast(`${record.version} 버전 이력이 저장되었습니다.`, 'success');
  };

  const handleDeleteVersion = (ver) => {
    setConfirmModal({
      title: '버전 이력 삭제',
      message: `[${ver.version}] ${ver.title} 이력을 삭제하시겠습니까?`,
      onConfirm: async () => {
        seededRef.current.versionHistory = true;
        await markCollectionSeeded('versionHistorySeeded');
        await deleteDocFromCloud('versionHistory', ver.id);
        setVersionHistory((prev) => prev.filter((v) => v.id !== ver.id));
        setConfirmModal(null);
        showToast(`[${ver.version}] 버전 이력이 삭제되었습니다.`, 'success');
      },
    });
  };

  // 지점별 사용자현황 저장 (추가 / 변경)
  const handleSaveBranchUser = () => {
    if (!editingUserModal) return;
    const code = String(editingUserModal.branchCode || '').trim();
    const name = String(editingUserModal.name || '').trim();
    if (!code || !name) {
      showToast('지점코드와 성명을 입력해주세요.', 'error');
      return;
    }
    const foundBranch = BRANCHES.find((b) => b.code === code);
    const branchName = foundBranch ? foundBranch.name : editingUserModal.branchName || code;
    const isEdit = Boolean(editingUserModal.id);
    const record = {
      id: isEdit ? editingUserModal.id : `usr-${code}-${Date.now()}`,
      branchCode: code,
      branchName,
      dept: editingUserModal.dept || '경영지원',
      position: editingUserModal.position || '담당(팀원)',
      name,
    };
    seededRef.current.branchUsers = true;
    markCollectionSeeded('branchUsersSeeded');
    setBranchUsers((prev) =>
      isEdit ? prev.map((u) => (u.id === record.id ? record : u)) : [...prev, record]
    );
    syncDocToCloud('branchUsers', record.id, record);
    setEditingUserModal(null);
    showToast(
      isEdit ? `${record.name}님 정보가 변경되었습니다.` : `${record.name}님이 추가되었습니다.`,
      'success'
    );
  };

  // 지점별 사용자현황 삭제
  const handleDeleteBranchUser = (user) => {
    setConfirmModal({
      title: '사용자 삭제',
      message: `[${user.branchCode} ${user.branchName}] ${user.name}(${user.position}) 사용자를 삭제하시겠습니까?`,
      onConfirm: async () => {
        seededRef.current.branchUsers = true;
        await markCollectionSeeded('branchUsersSeeded');
        await deleteDocFromCloud('branchUsers', user.id);
        setBranchUsers((prev) => prev.filter((u) => u.id !== user.id));
        setConfirmModal(null);
        showToast(`${user.name} 사용자가 삭제되었습니다.`, 'success');
      },
    });
  };

  // 실시규정 첨부파일 업로드 (PPT, PPTX, PDF, JPG, PNG)
  const handleAttachRegulationFile = async (reg, file) => {
    const check = validateRegFile(file);
    if (!check.ok) {
      showToast(check.message, 'error');
      return;
    }
    setRegFileBusyId(reg.id);
    try {
      const attached = await readAttachmentFile(file);
      const updated = {
        ...reg,
        isDeleted: false,
        fileName: attached.fileName,
        fileType: attached.fileType,
        fileSize: attached.fileSize,
      };
      await saveRegulationRecordWithFile(updated, attached.fileData);
      showToast(
        `[${attached.fileName}] (${formatFileSize(attached.fileSize)}) 업로드 완료`,
        'success'
      );
    } catch {
      showToast('파일 업로드 중 오류가 발생했습니다.', 'error');
    } finally {
      setRegFileBusyId('');
    }
  };

  // 실시규정 첨부파일 다운로드 (PPT, PPTX, PDF, JPG, PNG 원본 그대로 저장)
  const handleDownloadRegulationFile = async (reg) => {
    setRegFileBusyId(reg.id);
    try {
      const dataUrl = await resolveRegulationFileData(reg);
      if (dataUrl) {
        const blob = dataUrlToBlob(dataUrl, reg.fileType || 'application/octet-stream');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = reg.fileName || `${reg.title}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast(`[${reg.fileName || reg.title}] 다운로드를 시작합니다.`, 'success');
        return;
      }
      showToast(
        '원본 첨부파일이 아직 등록되지 않은 샘플 항목입니다. [등록/변경]에서 PPT·PDF·JPG·PNG 파일을 올려주세요.',
        'info'
      );
    } catch {
      showToast('파일 다운로드 중 오류가 발생했습니다.', 'error');
    } finally {
      setRegFileBusyId('');
    }
  };

  // 실시규정 이미지(JPG, PNG) 바로 미리보기
  const handlePreviewRegulationImage = async (reg) => {
    setRegFileBusyId(reg.id);
    try {
      const dataUrl = await resolveRegulationFileData(reg);
      if (dataUrl) {
        setZoomPhoto(dataUrl);
      } else {
        showToast('미리보기할 이미지 원본이 없습니다.', 'info');
      }
    } catch {
      showToast('이미지 미리보기 중 오류가 발생했습니다.', 'error');
    } finally {
      setRegFileBusyId('');
    }
  };

  // 청취조사표 AI 자동 분석 (제목 / 재해유형)
  const handleRunSurveyAI = (field) => {
    if (!surveyForm.content.trim()) {
      showToast('먼저 내용(경험담)을 입력해주세요.', 'error');
      return;
    }
    setAiLoadingField(field);
    setTimeout(() => {
      const auto = analyzeSurveyWithAI(surveyForm.location, surveyForm.content);
      setSurveyForm((prev) => ({
        ...prev,
        ...(field === 'title' ? { title: auto.title } : { hazardType: auto.hazardType }),
      }));
      setAiLoadingField('');
      showToast(
        field === 'title'
          ? 'AI가 위험요인 제목을 자동 생성했습니다.'
          : `AI가 재해유형(${auto.hazardType})을 자동 분류했습니다.`,
        'success'
      );
    }, 350);
  };

  const handleSubmitSurvey = async () => {
    if (!surveyForm.location.trim() || !surveyForm.content.trim()) {
      showToast('장소와 내용(경험담)을 입력해주세요.', 'error');
      return;
    }
    setIsSubmittingSurvey(true);
    try {
      const auto = analyzeSurveyWithAI(surveyForm.location, surveyForm.content);
      const resolvedHazard =
        surveyForm.hazardType && surveyForm.hazardType !== '직접작성하기'
          ? surveyForm.hazardType.trim()
          : surveyForm.customHazardType.trim() || auto.hazardType;
      const newSurvey = {
        id: `srv-${Date.now()}`,
        branchCode: profile.branchCode,
        branchName: profile.branch,
        location: surveyForm.location.trim(),
        content: surveyForm.content.trim(),
        title: surveyForm.title.trim() || auto.title,
        hazardType: resolvedHazard,
        photo: surveyForm.photo,
        author:
          surveyForm.author.trim() ||
          (isPublicSurveyMode ? '현장 제보자' : `${profile.name} / ${profile.position}`),
        brand:
          surveyForm.brand.trim() || (isPublicSurveyMode ? '현장/협력사' : profile.dept),
        source: isPublicSurveyMode ? 'qr_domain' : 'admin',
        createdAt: formatNowDateTime(),
      };
      seededRef.current.surveys = true;
      await markCollectionSeeded('surveysSeeded');
      const savedToCloud = await syncDocToCloud('surveys', newSurvey.id, newSurvey);
      setSurveys((prev) =>
        prev.some((s) => s.id === newSurvey.id) ? prev : [newSurvey, ...prev]
      );
      setSurveyForm({
        location: '',
        content: '',
        title: '',
        hazardType: '',
        customHazardType: '',
        photo: '',
        author: isPublicSurveyMode ? '' : `${profile.name} / ${profile.position}`,
        brand: '',
      });

      if (isPublicSurveyMode) {
        setPublicSurveySubmitted({ ...newSurvey, savedToCloud });
        showToast(
          savedToCloud
            ? '청취조사표가 클라우드에 실시간 저장되었습니다.'
            : '접수가 완료되었습니다. (네트워크 연결 상태를 확인해주세요)',
          savedToCloud ? 'success' : 'info'
        );
      } else {
        showToast('청취조사표가 클라우드에 저장되었습니다.', 'success');
        setPage('survey_select');
      }
    } finally {
      setIsSubmittingSurvey(false);
    }
  };
// 청취조사표 선택 항목 영구 삭제 (소프트 삭제 + 삭제 ID 이중 기록)
  const handleDeleteSelectedSurveys = () => {
    if (selectedSurveyIds.length === 0) {
      showToast('삭제할 청취조사표를 체크박스로 선택해주세요.', 'error');
      return;
    }
    const idsToDelete = [...selectedSurveyIds];
    setConfirmModal({
      title: '청취조사표 삭제',
      message: `선택한 ${idsToDelete.length}건의 청취조사표를 영구 삭제하시겠습니까?`,
      onConfirm: async () => {
        seededRef.current.surveys = true;
        const idSet = new Set(idsToDelete.map(String));
        idsToDelete.forEach((id) => deletedSurveyIdsRef.current.add(String(id)));
        writeLocalDeletedSurveyIds(deletedSurveyIdsRef.current);
        setSurveys((prev) => prev.filter((s) => !idSet.has(String(s.id))));
        setSelectedSurveyIds([]);
        setConfirmModal(null);
        await softDeleteSurveysInCloud(idsToDelete);
        showToast(
          `선택한 ${idsToDelete.length}건의 청취조사표가 영구 삭제되었습니다.`,
          'success'
        );
      },
    });
  };
  const handleTransferSurveysToRisk = () => {
    if (selectedSurveyIds.length === 0) {
      showToast('위험성평가로 이관할 청취조사표를 체크해주세요.', 'error');
      return;
    }
    const picked = surveys.filter((s) => selectedSurveyIds.includes(s.id));
    const converted = picked.map((s, idx) => ({
      id: `from-srv-${Date.now()}-${idx}`,
      hazardType: HAZARD_TYPES.includes(s.hazardType) ? s.hazardType : '직접입력',
      customHazard: HAZARD_TYPES.includes(s.hazardType) ? '' : s.hazardType,
      location: s.location,
      title: s.title,
      currentMeasure: '현장 점검 및 임시 주의 안내',
      beforeFreq: 2,
      beforeSev: 2,
      beforePhoto: s.photo || '',
      countermeasure: generateCountermeasureWithAI({ hazardType: s.hazardType, location: s.location }),
      dueDate: '2026-12-31',
      manager: profile.position,
      actionDate: '',
      afterFreq: 1,
      afterSev: 1,
      afterPhoto: '',
    }));
    setRegDraft((prev) => ({ ...prev, items: [...converted, ...prev.items] }));
    setSelectedSurveyIds([]);
    showToast(`${converted.length}건이 위험성평가(등록) 표에 반영되었습니다.`, 'success');
    setPage('risk_register');
  };

  // 위험성평가 등록 저장 (Page 10)
  const handleSaveAssessmentDraft = () => {
    if (!regDraft.title.trim() || regDraft.items.length === 0) {
      showToast('타이틀과 1건 이상의 위험요인을 입력해주세요.', 'error');
      return;
    }
    const defaultApprovers = (currentBranchUsers.length > 0 ? currentBranchUsers : INITIAL_BRANCH_USERS.slice(0, 3))
      .slice(0, 3)
      .map((u) => ({
        id: u.id,
        name: u.name,
        position: u.position,
        signed: false,
        signedAt: '',
        signatureImg: '',
      }));

    const newAsmt = {
      id: `asmt-${Date.now()}`,
      year: Number(regDraft.year),
      startMonth: Number(regDraft.startMonth),
      endMonth: Number(regDraft.endMonth),
      title: regDraft.title.trim(),
      workPeriod: `${regDraft.year}년 ${regDraft.startMonth}~${regDraft.endMonth}월`,
      createdAt: formatNowDateTime(),
      author: profile.name,
      branchCode: profile.branchCode,
      branchName: profile.branch,
      approvers: defaultApprovers,
      referrers: [],
      items: regDraft.items,
    };
    seededRef.current.assessments = true;
    markCollectionSeeded('assessmentsSeeded');
    setAssessments((prev) => [newAsmt, ...prev]);
    setActiveAssessmentId(newAsmt.id);
    syncDocToCloud('assessments', newAsmt.id, newAsmt);
    showToast('위험성평가가 클라우드에 저장되었습니다.', 'success');
    setPage('risk_results');
  };

  // 활성 위험성평가 수정 & 동기화
  const updateActiveAssessment = (updater, immediate = false) => {
    if (!activeAssessment) return;
    const updated = updater(activeAssessment);
    setAssessments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    if (immediate) syncDocToCloud('assessments', updated.id, updated);
    else debouncedSyncDocToCloud('assessments', updated.id, updated);
  };

  const updateActiveItemField = (itemId, field, value) => {
    updateActiveAssessment((asmt) => ({
      ...asmt,
      items: asmt.items.map((it) => (it.id === itemId ? { ...it, [field]: value } : it)),
    }));
  };

  // 결재선 추가 / 삭제
  const addApprovalMember = (role, staff) => {
    if (!activeAssessment) return;
    if (role === 'approvers') {
      const list = activeAssessment.approvers || [];
      if (list.some((x) => x.id === staff.id)) {
        showToast('이미 결재선에 포함된 사용자입니다.', 'info');
        return;
      }
      if (list.length >= 3) {
        showToast('결재자는 최대 3명까지 지정할 수 있습니다.', 'error');
        return;
      }
      updateActiveAssessment(
        (a) => ({
          ...a,
          approvers: [
            ...(a.approvers || []),
            { id: staff.id, name: staff.name, position: staff.position, signed: false, signedAt: '', signatureImg: '' },
          ],
        }),
        true
      );
      showToast(`${staff.name}(${staff.position})님이 결재자로 추가되었습니다.`, 'success');
    } else {
      const list = activeAssessment.referrers || [];
      if (list.some((x) => x.id === staff.id)) {
        showToast('이미 참조자에 포함된 사용자입니다.', 'info');
        return;
      }
      updateActiveAssessment(
        (a) => ({
          ...a,
          referrers: [...(a.referrers || []), { id: staff.id, name: staff.name, position: staff.position }],
        }),
        true
      );
      showToast(`${staff.name}(${staff.position})님이 참조자로 추가되었습니다.`, 'success');
    }
  };

  const removeApprovalMember = (role, staffId) => {
    updateActiveAssessment(
      (a) => ({
        ...a,
        [role]: (a[role] || []).filter((x) => x.id !== staffId),
      }),
      true
    );
  };

  // 1회 서명 등록 및 재사용 날인
  const applyApproverSignature = (approver, signatureImg) => {
    const sigKey = getSignatureKey(approver);
    if (signatureImg) {
      setSavedSignatures((prev) => ({ ...prev, [sigKey]: signatureImg }));
      syncDocToCloud('signatures', sigKey, {
        name: approver.name,
        position: approver.position,
        signatureImg,
      });
    }
    updateActiveAssessment(
      (a) => ({
        ...a,
        approvers: (a.approvers || []).map((ap) =>
          ap.id === approver.id
            ? {
                ...ap,
                signed: true,
                signatureImg: signatureImg || ap.signatureImg || savedSignatures[sigKey] || '',
                signedAt: formatNowDateTime(),
              }
            : ap
        ),
      }),
      true
    );
  };

  const toggleApproverSignature = (staffId) => {
    if (!activeAssessment) return;
    const target = (activeAssessment.approvers || []).find((ap) => ap.id === staffId);
    if (!target) return;

    if (target.signed) {
      updateActiveAssessment(
        (a) => ({
          ...a,
          approvers: (a.approvers || []).map((ap) =>
            ap.id === staffId ? { ...ap, signed: false, signedAt: '' } : ap
          ),
        }),
        true
      );
      showToast(`${target.name}(${target.position}) 결재가 취소되었습니다.`, 'info');
      return;
    }

    const sigKey = getSignatureKey(target);
    const reused = target.signatureImg || savedSignatures[sigKey];
    if (reused) {
      applyApproverSignature(target, reused);
      showToast(`${target.name}(${target.position})님의 등록된 서명이 자동 날인되었습니다.`, 'success');
      return;
    }
    setSignaturePadTarget({ approver: target });
  };

  // HTML 다운로드 / 공유
  const handleDownloadHtml = () => {
    if (!activeAssessment) {
      showToast('내보낼 위험성평가 문서를 선택해주세요.', 'error');
      return;
    }
    try {
      const html = buildExportHtml(activeAssessment, profile, savedSignatures);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeAssessment.title.replace(/\s+/g, '_')}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('HTML 보고서 파일이 다운로드되었습니다.', 'success');
    } catch {
      showToast('HTML 내보내기 중 오류가 발생했습니다.', 'error');
    }
  };

  const handleShareHtml = async () => {
    if (!activeAssessment) {
      showToast('공유할 위험성평가 문서를 선택해주세요.', 'error');
      return;
    }
    const html = buildExportHtml(activeAssessment, profile, savedSignatures);
    try {
      const file = new File([html], `${activeAssessment.title}.html`, { type: 'text/html' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: activeAssessment.title, files: [file] });
        showToast('공유가 완료되었습니다.', 'success');
        return;
      }
      handleDownloadHtml();
    } catch {
      handleDownloadHtml();
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} 복사 완료`, 'success');
    } catch {
      showToast('클립보드 복사를 지원하지 않는 환경입니다.', 'error');
    }
  };

  /* ---------------- 페이지 1: 오프닝 스플래시 ---------------- */
  if (page === 'splash') {
    const openingSrc = customOpeningImg || OPENING_IMAGE_CANDIDATES[openingCandidateIdx];
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-2">
        <div
          onClick={() => setPage('login')}
          className="relative w-full max-w-[430px] aspect-[9/16] max-h-[92vh] rounded-[30px] overflow-hidden shadow-2xl border-4 border-slate-800 bg-gradient-to-b from-[#990F24] via-[#6F0B1A] to-[#26050A] cursor-pointer flex flex-col justify-end"
        >
          {!openingImgFailed ? (
            <img
              src={openingSrc}
              alt="E-LAND 위험성평가 안전관리 시스템 오프닝"
              onError={() => {
                if (!customOpeningImg && openingCandidateIdx + 1 < OPENING_IMAGE_CANDIDATES.length) {
                  setOpeningCandidateIdx((prev) => prev + 1);
                } else {
                  setOpeningImgFailed(true);
                }
              }}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center font-black text-lg">
                  E
                </div>
                <span className="text-2xl font-black tracking-widest">E·LAND</span>
              </div>
              <div className="w-32 h-32 rounded-full bg-white/15 border-4 border-white/30 flex items-center justify-center shadow-xl mb-6">
                <Shield className="w-16 h-16 text-sky-300" />
              </div>
              <h1 className="text-4xl font-black tracking-tight mb-2">위험성평가</h1>
              <p className="text-sm font-bold text-rose-100">안전관리 시스템 (CSO)</p>
              <p className="text-xs text-rose-200/80 mt-1">안전하고 편리한 위험성평가 서비스</p>
            </div>
          )}

          <div className="relative z-10 px-8 pb-8 pt-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-center">
            <div className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-amber-200 text-[10px] font-extrabold mb-2">
              {latestVersion.version} · {latestVersion.date}
            </div>
            <p className="text-white text-xs font-extrabold tracking-widest mb-2 animate-pulse">
              LOADING...
            </p>
            <div className="w-full h-2 bg-white/25 rounded-full overflow-hidden">
              <div className="h-full bg-red-500 rounded-full w-4/5 animate-pulse" />
            </div>
            <p className="text-white/75 text-[11px] mt-2">화면을 터치하면 바로 로그인으로 이동합니다</p>
          </div>
        </div>
      </div>
    );
  }

  const isWidePage =
    wideMode || ['risk_register', 'risk_detail', 'print_share', 'users'].includes(page);

  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    surveyShareUrl
  )}`;
  const appShareQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    DEPLOYED_DOMAIN
  )}`;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-10">
      {/* A4 가로 인쇄 전용 스타일 */}
      <style>{`
        .print-only { display: none; }
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          body { background: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .print-container { max-width: 100% !important; box-shadow: none !important; border: none !important; padding: 0 !important; margin: 0 !important; }
          .print-overflow-visible { overflow: visible !important; }
          .print-table { min-width: 0 !important; width: 100% !important; }
          .print-page-break { page-break-before: always; margin-top: 0 !important; }
          .print-field {
            border: none !important;
            background: transparent !important;
            box-shadow: none !important;
            outline: none !important;
            resize: none !important;
            appearance: none !important;
            -webkit-appearance: none !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* 토스트 메시지 */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] no-print">
          <div
            className={`px-4 py-2.5 rounded-full shadow-xl text-xs sm:text-sm font-bold text-white flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-red-600'
                : toast.type === 'success'
                ? 'bg-emerald-600'
                : 'bg-[#0A3244]'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <div
        className={`mx-auto px-2.5 sm:px-4 pt-3 transition-all print-container ${
          isWidePage ? 'max-w-6xl' : 'max-w-[480px]'
        }`}
      >
        {/* QR 외부 청취조사표 직행 모드 전용 상단 배너 */}
        {isPublicSurveyMode ? (
          <div className="flex items-center justify-between gap-2 mb-2.5 bg-white px-3 py-2 rounded-2xl border border-blue-200 shadow-sm no-print">
            <div className="flex items-center gap-2 min-w-0">
              <SafeBrandIcon src={customIconImg} sizeClass="w-6 h-6" roundedClass="rounded-full" />
              <div className="min-w-0">
                <div className="text-xs font-black text-[#0A3244] truncate">
                  [{profile.branchCode}] {profile.branch} 현장 청취조사표
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  risk-assessment-neon.vercel.app · 실시간 접수
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-1 rounded-full text-[10px] font-extrabold shrink-0 inline-flex items-center gap-1 ${
                cloudStatus === 'connected'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Cloud className="w-3 h-3" />
              <span>{cloudStatus === 'connected' ? '실시간 연결됨' : '연결중'}</span>
            </span>
          </div>
        ) : (
          <>
            {/* 상단 유틸리티 바 */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5 no-print">
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-full border border-slate-200 shadow-sm text-xs font-extrabold text-[#0A3244]">
                <SafeBrandIcon
                  src={customIconImg}
                  sizeClass="w-6 h-6"
                  roundedClass="rounded-full"
                  badgeCount={branchSurveyCount}
                />
                <span>
                  [{profile.branchCode}] {profile.branch} · {profile.name} ({profile.position})
                </span>
                <button
                  type="button"
                  onClick={() => setShowVersionModal(true)}
                  className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black hover:bg-amber-200"
                  title="버전업 히스토리 보기"
                >
                  {latestVersion.version}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage('users')}
                  className="px-2.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1 shadow-sm"
                >
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                  <span>사용자({currentBranchUsers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWideMode((v) => !v)}
                  className="hidden sm:inline-flex px-2.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 items-center gap-1 shadow-sm"
                >
                  {isWidePage ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{isWidePage ? '모바일폭' : '넓게보기'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpeningImgFailed(false);
                    setOpeningCandidateIdx(0);
                    setPage('splash');
                  }}
                  className="px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700 inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3" />
                  <span>오프닝</span>
                </button>
                {page !== 'login' && (
                  <button
                    type="button"
                    onClick={() => setPage('login')}
                    className="px-2.5 py-1.5 rounded-full bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-800"
                  >
                    로그인
                  </button>
                )}
              </div>
            </div>

            {/* 로그인 이후 5가지 섹터 + 홈화면 바로가기 바 */}
            {page !== 'login' && <SectorQuickBar currentPage={page} onNavigate={setPage} />}
          </>
        )}
{/* 결재자 전용 실시간 결재요청 알람 배너 */}
        {!isPublicSurveyMode && myPendingApprovalAlerts.length > 0 && (
          <div className="mb-3 space-y-2 no-print">
            {myPendingApprovalAlerts.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-3 shadow-md flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                    <Bell className="w-4 h-4 text-red-600 animate-bounce shrink-0" />
                    <span>결재요청 알람 도착</span>
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 truncate mt-0.5">
                    {req.assessmentTitle}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    요청자: {req.requesterName} ({req.requesterPosition}) · {req.createdAt}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAssessmentId(req.assessmentId);
                      handleMarkApprovalAlertRead(req);
                      setPage('print_share');
                      setShowApprovalModal(true);
                    }}
                    className="px-2.5 py-2 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-[11px] shadow-sm whitespace-nowrap"
                  >
                    결재하기
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkApprovalAlertRead(req)}
                    className="p-1.5 rounded-lg bg-white hover:bg-amber-100 text-slate-500 border border-amber-200"
                    title="알람 닫기"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
                
        {/* 메인 카드 컨테이너 */}
        <div className="bg-white rounded-[26px] border-2 border-slate-300 shadow-lg p-4 sm:p-5 print-container">
          {/* ==================== PAGE 2: 로그인 ==================== */}
          {page === 'login' && (
            <div>
              <DarkHeader
                title="로그인"
                iconSrc={customIconImg}
                badgeCount={branchSurveyCount}
              />

              {/* 최신 버전 표시 및 버전업 히스토리 관리 버튼 */}
              <button
                type="button"
                onClick={() => setShowVersionModal(true)}
                className="w-full mb-4 py-2.5 px-4 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-sm"
              >
                <Info className="w-4 h-4 text-amber-700 shrink-0" />
                <span>버전업({latestVersion.version}) 적용 내역보기</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-black">
                  최신 {latestVersion.date}
                </span>
              </button>

              <div className="space-y-2.5 mb-4">
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4 bg-[#0A3244] text-white font-extrabold text-sm py-3 rounded-xl text-center">
                    지점코드
                  </div>
                  <input
                    type="text"
                    value={profile.branchCode}
                    onChange={(e) => handleBranchCodeChange(e.target.value)}
                    placeholder="4자리 코드 입력 (예: 8203)"
                    className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-center font-extrabold text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4 bg-[#0A3244] text-white font-extrabold text-sm py-3 rounded-xl text-center">
                    지점명
                  </div>
                  <select
                    value={BRANCHES.some((b) => b.code === profile.branchCode) ? profile.branchCode : ''}
                    onChange={(e) => handleBranchNameSelect(e.target.value)}
                    className="col-span-8 border-2 border-emerald-400 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-center font-extrabold text-sm bg-white outline-none"
                  >
                    <option value="">지점 선택 (40개 지점)</option>
                    {BRANCHES.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4 bg-[#0A3244] text-white font-extrabold text-sm py-3 rounded-xl text-center">
                    소속
                  </div>
                  <select
                    value={profile.dept}
                    onChange={(e) => setProfile({ ...profile, dept: e.target.value })}
                    className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-center font-bold text-sm bg-white outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4 bg-[#0A3244] text-white font-extrabold text-sm py-3 rounded-xl text-center">
                    직책
                  </div>
                  <select
                    value={profile.position}
                    onChange={(e) => setProfile({ ...profile, position: e.target.value })}
                    className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-center font-bold text-sm bg-white outline-none"
                  >
                    {POSITIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4 bg-[#0A3244] text-white font-extrabold text-sm py-3 rounded-xl text-center">
                    성명
                  </div>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    placeholder="성명 입력"
                    className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-center font-extrabold text-sm outline-none"
                  />
                </div>
              </div>

              {/* 지점 사용자현황 카드 */}
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-between gap-2 mb-3">
                <div>
                  <div className="text-xs font-extrabold text-[#0A3244] flex items-center gap-1">
                    <Users className="w-4 h-4 text-blue-600" />
                    <span>
                      [{profile.branchCode}] {profile.branch} 사용자현황
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    현재 지점 등록: <strong className="text-blue-700">{currentBranchUsers.length}명</strong> (전체{' '}
                    {branchUsers.length}명)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserFilterBranch(profile.branchCode);
                    setPage('users');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#0A3244] hover:bg-slate-800 text-white text-xs font-extrabold shrink-0"
                >
                  현황 확인/관리 →
                </button>
              </div>

              {/* Firebase 연결 상태 + 앱공유/설정 */}
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 mb-4">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-emerald-800 flex items-center gap-1">
                    <Cloud className="w-4 h-4 shrink-0" />
                    <span>
                      {cloudStatus === 'connected'
                        ? 'Firebase: 실시간 연결됨'
                        : cloudStatus === 'connecting'
                        ? 'Firebase: 연결 중...'
                        : '로컬 모드 동작중 (오프라인)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-700/90 mt-0.5 leading-snug">
                    {cloudError || '여러 기기의 위험성평가와 서명이 실시간 공유됩니다.'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleEnableMobileBadge}
                    title="모바일 홈화면 아이콘 알림 배지 켜기"
                    className={`p-2 rounded-xl border flex flex-col items-center text-[10px] font-bold transition ${
                      notifPermission === 'granted'
                        ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm'
                        : 'bg-white hover:bg-blue-50 border-blue-300 text-blue-700'
                    }`}
                  >
                    <Bell className="w-4 h-4 mb-0.5" />
                    <span>{notifPermission === 'granted' ? '알림켬' : '알림켜기'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowShareModal(true)}
                    className="p-2 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 flex flex-col items-center text-[10px] font-bold"
                  >
                    <QrCode className="w-4 h-4 mb-0.5" />
                    <span>앱공유</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(true)}
                    className="p-2 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 flex flex-col items-center text-[10px] font-bold"
                  >
                    <Settings className="w-4 h-4 mb-0.5" />
                    <span>설정</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!profile.branchCode || !profile.name.trim()) {
                    showToast('지점코드와 성명을 입력해주세요.', 'error');
                    return;
                  }
                  setSurveyForm((prev) => ({
                    ...prev,
                    author: `${profile.name} / ${profile.position}`,
                  }));
                  setPage('menu');
                }}
                className="w-full py-3.5 rounded-2xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-black text-base shadow-md transition"
              >
                다음 →
              </button>
            </div>
          )}

          {/* ==================== 지점별 사용자현황 관리 ==================== */}
          {page === 'users' && (
            <div>
              <DarkHeader
                title="사용자현황 관리"
                subtitle="지점별 사용자 리스트 확인 · 추가 · 변경 · 삭제 (NO / 지점코드 / 지점명 / 소속 / 직책 / 성명)"
                showHomeBtn
                onGoHome={() => setPage('menu')}
              />

              <div className="flex flex-wrap items-center gap-2 mb-3">
                <div className="px-3 py-2 rounded-xl bg-[#0A3244] text-white font-extrabold text-xs">
                  지점 선택
                </div>
                <select
                  value={userFilterBranch}
                  onChange={(e) => setUserFilterBranch(e.target.value)}
                  className="border-2 border-slate-300 rounded-xl px-3 py-2 text-xs font-extrabold bg-white"
                >
                  <option value="ALL">전체 지점 ({branchUsers.length}명)</option>
                  {BRANCHES.map((b) => {
                    const cnt = branchUsers.filter((u) => u.branchCode === b.code).length;
                    return (
                      <option key={b.code} value={b.code}>
                        [{b.code}] {b.name} ({cnt}명)
                      </option>
                    );
                  })}
                </select>
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="성명, 지점코드, 지점명, 소속, 직책 검색"
                    className="w-full border-2 border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs outline-none focus:border-[#0A3244]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const defaultCode = userFilterBranch === 'ALL' ? profile.branchCode : userFilterBranch;
                    const found = BRANCHES.find((b) => b.code === defaultCode) || BRANCHES[10];
                    setEditingUserModal({
                      id: '',
                      branchCode: found.code,
                      branchName: found.name,
                      dept: '경영지원',
                      position: '담당(팀원)',
                      name: '',
                    });
                  }}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-extrabold text-xs inline-flex items-center gap-1 shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>사용자 추가</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-300">
                <table className="w-full min-w-[640px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0A3244] text-white text-center">
                      <th className="p-2.5 w-12">NO</th>
                      <th className="p-2.5 w-24">지점코드</th>
                      <th className="p-2.5 w-28">지점명</th>
                      <th className="p-2.5 w-28">소속</th>
                      <th className="p-2.5 w-24">직책</th>
                      <th className="p-2.5 w-24">성명</th>
                      <th className="p-2.5 w-44">관리 (적용 / 변경 / 삭제)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBranchUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-400">
                          등록된 사용자가 없습니다. [+ 사용자 추가]로 등록해주세요.
                        </td>
                      </tr>
                    ) : (
                      filteredBranchUsers.map((u, idx) => (
                        <tr key={u.id} className="border-t border-slate-200 text-center hover:bg-slate-50">
                          <td className="p-2.5 font-bold">{idx + 1}</td>
                          <td className="p-2.5 font-extrabold text-slate-700">{u.branchCode}</td>
                          <td className="p-2.5 font-bold">{u.branchName}</td>
                          <td className="p-2.5">{u.dept}</td>
                          <td className="p-2.5 font-semibold text-blue-700">{u.position}</td>
                          <td className="p-2.5 font-black text-slate-900">{u.name}</td>
                          <td className="p-2">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setProfile({
                                    branchCode: u.branchCode,
                                    branch: u.branchName,
                                    dept: u.dept,
                                    position: u.position,
                                    name: u.name,
                                  });
                                  showToast(`[${u.branchCode}] ${u.name}(${u.position}) 계정 적용됨`, 'success');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 font-bold text-[11px] whitespace-nowrap"
                              >
                                적용
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserModal({ ...u })}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] whitespace-nowrap"
                              >
                                변경
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBranchUser(u)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-[11px] whitespace-nowrap"
                              >
                                삭제
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setPage('login')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 로그인
                </button>
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  홈화면 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 3: 메인 메뉴 ==================== */}
          {page === 'menu' && (
            <div>
              <div className="bg-red-600 text-white rounded-2xl py-3.5 px-4 text-center shadow-md mb-4 flex items-center justify-center gap-3">
                <SafeBrandIcon
                  src={customIconImg}
                  sizeClass="w-11 h-11"
                  badgeCount={branchSurveyCount}
                />
                <h1 className="text-2xl font-black tracking-wide">위험성평가</h1>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                {[
                  {
                    id: 'regulations',
                    title: '위험성평가\n(실시규정)',
                    icon: FileText,
                    iconSrc: '/icon-menu-regulation.png',
                    bg: 'from-indigo-50 to-white border-indigo-300 text-indigo-900',
                    iconBg: 'bg-indigo-600',
                    badge: `${filteredRegulations.length}건`,
                  },
                  {
                    id: 'survey_connect',
                    title: '청취 조사표',
                    icon: ClipboardList,
                    iconSrc: '/icon-menu-survey.png',
                    bg: 'from-blue-50 to-white border-blue-400 text-blue-900',
                    iconBg: 'bg-blue-600',
                    badge: `${surveys.length}건`,
                  },
                  {
                    id: 'risk_register',
                    title: '위험성평가\n(등록)',
                    icon: ClipboardCheck,
                    iconSrc: '/icon-menu-register.png',
                    bg: 'from-cyan-50 to-white border-cyan-400 text-cyan-950',
                    iconBg: 'bg-cyan-600',
                    badge: '작성',
                  },
                  {
                    id: 'risk_results',
                    title: '위험성평가\n(결과보기)',
                    icon: BarChart3,
                    iconSrc: '/icon-menu-result.png',
                    bg: 'from-amber-50 to-white border-amber-400 text-amber-950',
                    iconBg: 'bg-amber-500',
                    badge: `${assessments.length}건`,
                  },
                  {
                    id: 'print_select',
                    title: '출력 공유',
                    icon: Printer,
                    iconSrc: '/icon-menu-print.png',
                    bg: 'from-violet-50 to-white border-violet-400 text-violet-950',
                    iconBg: 'bg-violet-600',
                    badge: 'A4·결재',
                  },
                  {
                    id: 'users',
                    title: '지점별\n사용자현황',
                    icon: Users,
                    iconSrc: '/icon-menu-users.png',
                    bg: 'from-emerald-50 to-white border-emerald-400 text-emerald-950',
                    iconBg: 'bg-emerald-600',
                    badge: `${currentBranchUsers.length}명`,
                  },
                ].map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => setPage(tile.id)}
                      className={`relative rounded-2xl border-2 bg-gradient-to-b ${tile.bg} p-4 shadow hover:shadow-md active:scale-[0.98] transition flex flex-col items-center justify-center gap-2.5 min-h-[144px]`}
                    >
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/90 border border-slate-200 text-[10px] font-extrabold text-slate-700 z-10">
                        {tile.badge}
                      </span>
                      <MenuTileIcon
                        src={tile.iconSrc}
                        alt={tile.title.replace('\n', ' ')}
                        fallbackIcon={Icon}
                        iconBg={tile.iconBg}
                      />
                      <span className="font-black text-sm text-center whitespace-pre-line leading-tight">
                        {tile.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('login')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 이전
                </button>
                <button
                  type="button"
                  onClick={() => setPage('regulations')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  다음 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 4: 실시규정 (등록/삭제/다운로드) ==================== */}
          {page === 'regulations' && (
            <div>
              <DarkHeader
                title="실시규정 (등록)"
                subtitle="연도별 실시규정 등록 · 영구 삭제 · 첨부파일(PPT, PDF, JPG, PNG) 업로드/다운로드"
                showHomeBtn
                onGoHome={() => setPage('menu')}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRegYear((y) => y - 1);
                      setSelectedRegIds([]);
                    }}
                    className="p-2 rounded-lg bg-slate-200 hover:bg-slate-300"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="px-4 py-1.5 rounded-lg bg-[#0A3244] text-white font-black text-sm">
                    {regYear}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRegYear((y) => y + 1);
                      setSelectedRegIds([]);
                    }}
                    className="p-2 rounded-lg bg-slate-200 hover:bg-slate-300"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewRegForm({
                        date: formatToday(),
                        title: `${String(regYear).slice(-2)}년 ${filteredRegulations.length + 1}차 관리규정`,
                        fileName: '',
                        fileData: '',
                        fileType: '',
                        fileSize: 0,
                      });
                      setShowAddRegModal(true);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0A3244] hover:bg-slate-800 text-white font-bold text-sm"
                  >
                    등록
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedRegIds.length === 0) {
                        showToast('삭제할 규정을 체크박스로 선택해주세요.', 'error');
                        return;
                      }
                      const idsToDelete = [...selectedRegIds];
                      setConfirmModal({
                        title: '실시규정 삭제',
                        message: `선택한 ${idsToDelete.length}건의 실시규정을 영구 삭제하시겠습니까?`,
                        onConfirm: async () => {
                          seededRef.current.regulations = true;
                          const idSet = new Set(idsToDelete.map(String));
                          idsToDelete.forEach((id) => deletedRegIdsRef.current.add(String(id)));
                          writeLocalDeletedRegIds(deletedRegIdsRef.current);
                          setRegulations((prev) => {
                            const next = prev.filter((r) => !idSet.has(String(r.id)));
                            writeLocalRegulations(next);
                            return next;
                          });
                          setSelectedRegIds([]);
                          setConfirmModal(null);
                          await softDeleteRegulationsInCloud(idsToDelete);
                          showToast('선택한 실시규정이 영구 삭제되었습니다.', 'success');
                        },
                      });
                    }}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm"
                  >
                    삭제
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5 px-1">
                <span>지원 파일: PPT, PPTX, PDF, JPG, PNG (최대 15MB)</span>
                <span className="sm:hidden font-bold text-blue-600">← 표 좌우 스크롤 →</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-300 mb-4">
                <table className="w-full min-w-[580px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0A3244] text-white text-center">
                      <th className="p-2 w-8">
                        <input
                          type="checkbox"
                          checked={
                            filteredRegulations.length > 0 &&
                            selectedRegIds.length === filteredRegulations.length
                          }
                          onChange={(e) =>
                            setSelectedRegIds(
                              e.target.checked ? filteredRegulations.map((r) => r.id) : []
                            )
                          }
                        />
                      </th>
                      <th className="p-2 w-9 whitespace-nowrap">NO</th>
                      <th className="p-2 w-24 whitespace-nowrap">작성일</th>
                      <th className="p-2 min-w-[200px] sm:min-w-[260px]">제목</th>
                      <th className="p-2 w-16 whitespace-nowrap">작성자</th>
                      <th className="p-2 w-40 whitespace-nowrap">첨부파일 (PPT·PDF·IMG)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRegulations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400">
                          {regYear}년에 등록된 실시규정이 없습니다.
                        </td>
                      </tr>
                    ) : (
                      filteredRegulations.map((reg, idx) => {
                        const extLabel = getFileExt(reg.fileName).toUpperCase();
                        const isBusy = regFileBusyId === reg.id;
                        const canPreviewImg = isImageFileName(reg.fileName);

                        return (
                          <tr key={reg.id} className="border-t border-slate-200 text-center hover:bg-slate-50">
                            <td className="p-2">
                              <input
                                type="checkbox"
                                checked={selectedRegIds.includes(reg.id)}
                                onChange={(e) =>
                                  setSelectedRegIds((prev) =>
                                    e.target.checked ? [...prev, reg.id] : prev.filter((id) => id !== reg.id)
                                  )
                                }
                              />
                            </td>
                            <td className="p-2 font-bold whitespace-nowrap">{idx + 1}</td>
                            <td className="p-2 text-[11px] whitespace-nowrap text-slate-600">{reg.date}</td>
                            <td className="p-2.5 text-left font-extrabold text-[13px] text-slate-900 leading-snug break-keep min-w-[200px] sm:min-w-[260px]">
                              {reg.title}
                            </td>
                            <td className="p-2 whitespace-nowrap font-semibold text-slate-700">
                              {reg.author}
                            </td>
                            <td className="p-2">
                              <div className="flex flex-col items-center gap-1">
                                {reg.fileName ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDownloadRegulationFile(reg)}
                                    title={reg.fileName}
                                    className="text-[10px] text-blue-700 hover:underline font-bold max-w-[144px] inline-flex items-center gap-1"
                                  >
                                    {extLabel && (
                                      <span
                                        className={`px-1 py-0.5 rounded border text-[9px] font-black shrink-0 ${getFileBadgeStyle(
                                          reg.fileName
                                        )}`}
                                      >
                                        {extLabel}
                                      </span>
                                    )}
                                    <span className="truncate">{reg.fileName}</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-400">첨부 없음</span>
                                )}
                                {reg.fileSize > 0 && (
                                  <span className="text-[9px] text-slate-400 leading-none">
                                    {formatFileSize(reg.fileSize)}
                                  </span>
                                )}
                                <div className="flex items-center justify-center gap-1 flex-wrap">
                                  {reg.fileName && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleDownloadRegulationFile(reg)}
                                      className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 whitespace-nowrap"
                                    >
                                      {isBusy ? '처리중' : '다운'}
                                    </button>
                                  )}
                                  {reg.fileName && canPreviewImg && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handlePreviewRegulationImage(reg)}
                                      className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-300 whitespace-nowrap"
                                    >
                                      보기
                                    </button>
                                  )}
                                  <label className="cursor-pointer text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 border border-slate-300 whitespace-nowrap">
                                    {isBusy ? '저장중' : '등록/변경'}
                                    <input
                                      type="file"
                                      accept={REG_ACCEPT_ATTR}
                                      disabled={isBusy}
                                      className="hidden"
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        e.target.value = '';
                                        if (!f) return;
                                        await handleAttachRegulationFile(reg, f);
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 홈화면
                </button>
                <button
                  type="button"
                  onClick={() => setPage('survey_connect')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  청취조사표 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 6: 청취조사표 (접속) ==================== */}
          {page === 'survey_connect' && (
            <div>
              <DarkHeader
                title="청취조사표 (접속)"
                showHomeBtn
                onGoHome={() => setPage('menu')}
              />

              {/* 1. 상단 배치: 청취조사표 직접 작성하기 (파란색 바탕 / 흰색 텍스트) */}
              <button
                type="button"
                onClick={() => setPage('survey_write')}
                className="w-full py-5 px-4 rounded-2xl bg-[#2563EB] hover:bg-blue-700 text-white font-black text-lg shadow-lg transition mb-3 flex flex-col items-center justify-center gap-1"
              >
                <span>청취조사표 직접 작성하기</span>
                <span className="text-xs font-medium text-blue-100">
                  위험요인 경험담 입력 · AI 자동 분석 · 현장 사진 등록
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPage('survey_select')}
                className="w-full py-2.5 px-4 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 font-extrabold text-xs mb-4"
              >
                접수된 청취조사표 목록 보기 ({surveys.length}건) →
              </button>

              <div className="border-t-2 border-dashed border-slate-300 my-4" />

              {/* 2. 하단 배치: QR 코드(공유용) (회색 바탕 / 검정 텍스트 / risk-assessment-neon.vercel.app 연동) */}
              <div className="rounded-2xl bg-slate-200 border border-slate-300 p-4 text-black text-center mb-4">
                <div className="inline-block w-full py-2 px-3 rounded-xl bg-slate-300 text-black font-black text-sm mb-3">
                  QR 코드 (공유용)
                </div>

                <div className="inline-block p-3 bg-white rounded-2xl border border-slate-300 shadow-sm mb-3">
                  <img
                    src={qrApiUrl}
                    alt="청취조사표 공유 QR 코드"
                    className="w-40 h-40 mx-auto object-contain"
                  />
                </div>

                <p className="text-xs font-extrabold text-black mb-1">
                  도메인 연동: risk-assessment-neon.vercel.app ([{profile.branchCode}] {profile.branch})
                </p>
                <p className="text-[11px] font-medium text-slate-700 mb-2.5 leading-snug">
                  현장 직원·협력사가 QR 스캔 또는 URL 접속 시 로그인 없이 바로 청취조사표를 작성하고
                  클라우드에 실시간 저장됩니다.
                </p>

                <input
                  type="text"
                  value={surveyShareUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSurveyShareUrl(val);
                    setCustomShareUrlEdited(true);
                    debouncedSyncDocToCloud('settings', 'shared_config', { surveyShareUrl: val }, 500);
                  }}
                  className="w-full bg-white border border-slate-400 rounded-xl px-3 py-2 text-[11px] text-black font-semibold mb-2.5 outline-none"
                />

                <div className="grid grid-cols-2 gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => copyText(surveyShareUrl, '청취조사표 접속 URL')}
                    className="py-2.5 rounded-xl bg-slate-300 hover:bg-slate-400 text-black font-extrabold text-xs inline-flex items-center justify-center gap-1.5 border border-slate-400"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>URL 복사</span>
                  </button>
                  <a
                    href={surveyShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 rounded-xl bg-white hover:bg-slate-100 text-black font-extrabold text-xs inline-flex items-center justify-center gap-1.5 border border-slate-400"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>도메인 열기</span>
                  </a>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPublicSurveyMode(true);
                      setPublicSurveySubmitted(null);
                      setSurveyForm((prev) => ({ ...prev, author: '' }));
                      setPage('survey_write');
                    }}
                    className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-white text-black font-bold border border-slate-300"
                  >
                    QR 접속화면 미리보기
                  </button>
                  {customShareUrlEdited && (
                    <button
                      type="button"
                      onClick={() => {
                        const resetUrl = buildSurveyShareUrl(profile.branchCode, profile.branch);
                        setCustomShareUrlEdited(false);
                        setSurveyShareUrl(resetUrl);
                        syncDocToCloud('settings', 'shared_config', { surveyShareUrl: resetUrl });
                        showToast('기본 도메인 주소로 복원되었습니다.', 'info');
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-300 hover:bg-slate-400 text-black font-bold border border-slate-400 shrink-0"
                    >
                      기본 주소 복원
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 이전
                </button>
                <button
                  type="button"
                  onClick={() => setPage('survey_write')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  다음 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 7: 청취조사표 (작성) ==================== */}
          {page === 'survey_write' && (
            <div>
              <DarkHeader
                title="청취조사표 (작성)"
                subtitle={
                  isPublicSurveyMode
                    ? `[${profile.branchCode}] ${profile.branch} 위험요인 제보 · 제출 시 클라우드에 실시간 저장됩니다.`
                    : undefined
                }
                showHomeBtn={!isPublicSurveyMode}
                onGoHome={() => setPage('menu')}
              />

              {/* QR 직행 모드 제출 완료 화면 */}
              {isPublicSurveyMode && publicSurveySubmitted ? (
                <div className="py-6 px-3 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                    <Check className="w-9 h-9" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#0A3244] mb-1">
                      청취조사표 접수가 완료되었습니다!
                    </h2>
                    <p className="text-xs text-slate-600">
                      안전관리자 시스템(청취조사표 목록)에 실시간으로 저장되었습니다.
                    </p>
                  </div>

                  <div className="text-left p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div>
                      <span className="font-bold text-slate-500">접수 지점:</span>{' '}
                      <strong className="text-[#0A3244]">
                        [{publicSurveySubmitted.branchCode}] {publicSurveySubmitted.branchName}
                      </strong>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">장소:</span>{' '}
                      <strong>{publicSurveySubmitted.location}</strong>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">재해유형:</span>{' '}
                      <strong className="text-blue-700">{publicSurveySubmitted.hazardType}</strong>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">제목(위험요인):</span>{' '}
                      <span>{publicSurveySubmitted.title}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">접수 시각:</span>{' '}
                      <span>{publicSurveySubmitted.createdAt}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPublicSurveySubmitted(null)}
                    className="w-full py-3.5 rounded-2xl bg-[#2563EB] hover:bg-blue-700 text-white font-black text-sm shadow-md"
                  >
                    + 다른 위험요소 추가 작성하기
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPublicSurveyMode(false);
                      setPublicSurveySubmitted(null);
                      setPage('survey_select');
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                  >
                    관리자 앱(접수 목록)으로 이동
                  </button>
                </div>
              ) : (
                <>
                  {/* QR 직행 모드일 때 접수 지점 확인 및 변경 */}
                  {isPublicSurveyMode && (
                    <div className="grid grid-cols-12 gap-2 items-center mb-3 p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                      <div className="col-span-4 bg-[#0A3244] text-white font-bold text-xs py-2 rounded-lg text-center">
                        접수 지점
                      </div>
                      <select
                        value={
                          BRANCHES.some((b) => b.code === profile.branchCode)
                            ? profile.branchCode
                            : ''
                        }
                        onChange={(e) => handleBranchNameSelect(e.target.value)}
                        className="col-span-8 border-2 border-sky-300 rounded-lg px-2.5 py-1.5 text-xs font-extrabold bg-white outline-none"
                      >
                        {BRANCHES.map((b) => (
                          <option key={b.code} value={b.code}>
                            [{b.code}] {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-3 mb-4">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4 bg-[#0A3244] text-white font-bold text-sm py-3 rounded-xl text-center">
                        장소
                      </div>
                      <input
                        type="text"
                        value={surveyForm.location}
                        onChange={(e) => setSurveyForm({ ...surveyForm, location: e.target.value })}
                        placeholder="층 / 위치 입력 (예: 2층 중앙 통로)"
                        className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-sm outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-stretch">
                      <div className="col-span-4 bg-[#0A3244] text-white font-bold text-sm rounded-xl flex flex-col items-center justify-center p-2 text-center">
                        <span>내용</span>
                        <span className="text-[11px] font-normal text-sky-200">(경험담)</span>
                      </div>
                      <textarea
                        rows={3}
                        value={surveyForm.content}
                        onChange={(e) => setSurveyForm({ ...surveyForm, content: e.target.value })}
                        placeholder="위험요소 경험담을 적어주세요 (예: 바닥 타일이 들떠 발이 걸림)"
                        className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2 text-sm outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-stretch">
                      <div className="col-span-4 bg-[#0A3244] text-white font-bold rounded-xl flex flex-col items-center justify-center p-2 gap-1.5 text-center">
                        <span className="text-sm leading-tight">
                          제목
                          <br />
                          <span className="text-[11px] font-normal text-sky-200">(위험요인)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRunSurveyAI('title')}
                          disabled={aiLoadingField === 'title'}
                          className="w-full py-1 px-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#0A3244] font-extrabold text-[11px] inline-flex items-center justify-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          {aiLoadingField === 'title' ? '분석중' : 'AI생성'}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={surveyForm.title}
                        onChange={(e) => setSurveyForm({ ...surveyForm, title: e.target.value })}
                        placeholder="내용(경험담)을 근거로 AI로 자동생성됩니다"
                        className="col-span-8 border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2 text-sm outline-none"
                      />
                    </div>

                    {/* 재해유형 (기본 옵션 텍스트: 직접작성하기) */}
                    <div className="grid grid-cols-12 gap-2 items-stretch">
                      <div className="col-span-4 bg-[#0A3244] text-white font-bold rounded-xl flex flex-col items-center justify-center p-2 gap-1.5 text-center">
                        <span className="text-sm leading-tight">재해유형</span>
                        <button
                          type="button"
                          onClick={() => handleRunSurveyAI('hazardType')}
                          disabled={aiLoadingField === 'hazardType'}
                          className="w-full py-1 px-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#0A3244] font-extrabold text-[11px] inline-flex items-center justify-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          {aiLoadingField === 'hazardType' ? '분석중' : 'AI생성'}
                        </button>
                      </div>
                      <div className="col-span-8 space-y-1.5">
                        <select
                          value={surveyForm.hazardType}
                          onChange={(e) => setSurveyForm({ ...surveyForm, hazardType: e.target.value })}
                          className="w-full border-2 border-slate-300 focus:border-[#0A3244] rounded-xl px-3 py-2.5 text-sm font-bold bg-slate-50 outline-none"
                        >
                          <option value="">직접작성하기</option>
                          {HAZARD_TYPES.filter((h) => h !== '직접입력').map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                        {!surveyForm.hazardType && (
                          <input
                            type="text"
                            value={surveyForm.customHazardType}
                            onChange={(e) =>
                              setSurveyForm({ ...surveyForm, customHazardType: e.target.value })
                            }
                            placeholder="재해유형 직접 입력 (미입력 시 AI 자동분석)"
                            className="w-full border-2 border-sky-200 focus:border-[#0A3244] rounded-xl px-3 py-2 text-xs outline-none"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4 bg-[#0A3244] text-white font-bold text-sm py-3 rounded-xl text-center">
                        사진 등록
                      </div>
                      <div className="col-span-8 flex items-center gap-2">
                        <label className="flex-1 cursor-pointer border-2 border-dashed border-slate-300 hover:border-[#0A3244] rounded-xl px-3 py-2.5 text-xs font-bold text-slate-600 flex items-center justify-center gap-1.5 bg-slate-50">
                          <Camera className="w-4 h-4 text-blue-600" />
                          <span>{surveyForm.photo ? '사진 변경' : '사진 등록 (클라우드 저장)'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const url = await compressImageFile(f);
                              setSurveyForm((prev) => ({ ...prev, photo: url }));
                              showToast('사진이 등록되었습니다.', 'success');
                            }}
                          />
                        </label>
                        {surveyForm.photo && (
                          <img
                            src={surveyForm.photo}
                            alt="미리보기"
                            onClick={() => setZoomPhoto(surveyForm.photo)}
                            className="w-12 h-12 rounded-xl object-cover border cursor-pointer"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4 bg-blue-500 text-white font-bold text-sm py-2.5 rounded-xl text-center">
                        작성자
                      </div>
                      <input
                        type="text"
                        value={surveyForm.author}
                        onChange={(e) => setSurveyForm({ ...surveyForm, author: e.target.value })}
                        placeholder="성명 / 연락처"
                        className="col-span-8 border-2 border-slate-300 rounded-xl px-3 py-2 text-sm outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4 bg-blue-500 text-white font-bold text-sm py-2.5 rounded-xl text-center">
                        브랜드명
                      </div>
                      <input
                        type="text"
                        value={surveyForm.brand}
                        onChange={(e) => setSurveyForm({ ...surveyForm, brand: e.target.value })}
                        placeholder="예: 아디다스"
                        className="col-span-8 border-2 border-slate-300 rounded-xl px-3 py-2 text-sm outline-none"
                      />
                    </div>
                  </div>

                  {isPublicSurveyMode ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={isSubmittingSurvey}
                        onClick={handleSubmitSurvey}
                        className="w-full py-3.5 rounded-2xl bg-[#253BFF] hover:bg-[#1a2ee0] disabled:bg-slate-400 text-white font-black text-base shadow-md transition"
                      >
                        {isSubmittingSurvey ? '클라우드 저장 중...' : '청취조사표 제출 (실시간 저장)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPublicSurveyMode(false);
                          setPage('survey_connect');
                        }}
                        className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs"
                      >
                        ← 관리자 화면으로 돌아가기
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPage('survey_connect')}
                        className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                      >
                        ← 이전
                      </button>
                      <button
                        type="button"
                        disabled={isSubmittingSurvey}
                        onClick={handleSubmitSurvey}
                        className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] disabled:bg-slate-400 text-white font-extrabold text-sm"
                      >
                        {isSubmittingSurvey ? '저장 중...' : '저장 및 다음 →'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ==================== PAGE 8: 청취조사표 (선택) ==================== */}
          {page === 'survey_select' && (
            <div>
              <DarkHeader
                title="청취조사표 (선택)"
                subtitle="청취조사표 → 위험성평가로 등록할 항목을 선택하세요."
                showHomeBtn
                onGoHome={() => setPage('menu')}
              />
{/* 청취조사표 건수 표시 + 선택 삭제 버튼 */}
              <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
                <span className="text-xs font-extrabold text-slate-700">
                  전체 <strong className="text-blue-700">{surveys.length}건</strong> · 선택{' '}
                  <strong className="text-red-600">{selectedSurveyIds.length}건</strong>
                </span>
                <button
                  type="button"
                  onClick={handleDeleteSelectedSurveys}
                  className={`px-3 py-1.5 rounded-lg font-extrabold text-xs inline-flex items-center gap-1 transition shadow-sm ${
                    selectedSurveyIds.length > 0
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-rose-100 hover:bg-rose-200 text-rose-700 border border-rose-200'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    선택 삭제{selectedSurveyIds.length > 0 ? ` (${selectedSurveyIds.length})` : ''}
                  </span>
                </button>
              </div>
              <div className="rounded-xl border border-slate-300 bg-white shadow-sm overflow-hidden mb-4">
                <table
                  className="w-full border-collapse"
                  style={{ tableLayout: 'fixed', width: '100%' }}
                >
                  <colgroup>
                    <col style={{ width: '8%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '15%' }} />
                    <col style={{ width: '39%' }} />
                    <col style={{ width: '22%' }} />
                  </colgroup>

                  <thead>
                    <tr className="bg-slate-200 text-slate-900 text-center font-extrabold text-[11px] sm:text-xs">
                      <th className="py-2 px-0.5">
                        <input
                          type="checkbox"
                          title="전체 선택"
                          checked={
                            surveys.length > 0 &&
                            selectedSurveyIds.length === surveys.length
                          }
                          onChange={(e) =>
                            setSelectedSurveyIds(
                              e.target.checked ? surveys.map((s) => s.id) : []
                            )
                          }
                          className="w-4 h-4 accent-blue-600 cursor-pointer align-middle"
                        />
                      </th>
                      <th className="py-2 px-1">장소</th>
                      <th className="py-2 px-1">재해유형</th>
                      <th className="py-2 px-1.5">제목</th>
                      <th className="py-2 px-1">사진</th>
                    </tr>
                  </thead>

                  <tbody>
                    {surveys.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-xs text-slate-400">
                          접수된 청취조사표가 없습니다.
                        </td>
                      </tr>
                    ) : (
                      surveys.map((s) => {
                        const isChecked = selectedSurveyIds.includes(s.id);
                        return (
                          <tr
                            key={s.id}
                            className={`border-t border-slate-200 align-middle transition-colors ${
                              isChecked ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                            }`}
                          >
                            {/* 1. 선택 (8%) */}
                            <td className="py-2.5 px-0.5 text-center">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) =>
                                  setSelectedSurveyIds((prev) =>
                                    e.target.checked
                                      ? [...prev, s.id]
                                      : prev.filter((id) => id !== s.id)
                                  )
                                }
                                className="w-4 h-4 accent-blue-600 cursor-pointer"
                              />
                            </td>

                            {/* 2. 장소 (16% · 최대 3줄) */}
                            <td className="py-2.5 px-1 text-center">
                              <div
                                className="font-bold text-slate-800 leading-tight"
                                style={{
                                  fontSize: '11px',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  overflowWrap: 'anywhere',
                                  wordBreak: 'break-word',
                                }}
                              >
                                {s.location || '-'}
                              </div>
                              {(s.branchName || s.source === 'qr_domain') && (
                                <div className="flex items-center justify-center gap-0.5 mt-1 flex-wrap">
                                  {s.branchName && (
                                    <span className="text-[9px] px-1 py-0.5 rounded bg-slate-100 text-slate-600 font-bold leading-none">
                                      {s.branchName}
                                    </span>
                                  )}
                                  {s.source === 'qr_domain' && (
                                    <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-100 text-emerald-700 font-extrabold leading-none">
                                      QR
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* 3. 재해유형 (15% · 최대 2줄) */}
                            <td className="py-2.5 px-1 text-center">
                              <div
                                className="font-extrabold text-blue-700 leading-tight"
                                style={{
                                  fontSize: '11px',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  overflowWrap: 'anywhere',
                                  wordBreak: 'break-word',
                                }}
                              >
                                {s.hazardType || '-'}
                              </div>
                            </td>

                            {/* 4. 제목 (39% · 최대 5줄) */}
                            <td className="py-2.5 px-1.5 text-left">
                              <div
                                className="font-bold text-slate-900 leading-snug"
                                style={{
                                  fontSize: '11.5px',
                                  display: '-webkit-box',
                                  WebkitLineClamp: 5,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  overflowWrap: 'anywhere',
                                  wordBreak: 'break-word',
                                }}
                              >
                                {s.title || '-'}
                              </div>
                            </td>

                            {/* 5. 사진 (22% · 60x60px 확대 버튼) */}
                            <td className="py-2 px-1 text-center">
                              {s.photo ? (
                                <button
                                  type="button"
                                  onClick={() => setZoomPhoto(s.photo)}
                                  className="relative block mx-auto rounded-lg overflow-hidden border border-slate-300 shadow-sm active:scale-95 transition-transform"
                                  style={{ width: '60px', height: '60px' }}
                                >
                                  <img
                                    src={s.photo}
                                    alt="현장 사진"
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[9px] font-bold py-0.5 leading-none">
                                    확대
                                  </span>
                                </button>
                              ) : (
                                <div
                                  className="mx-auto rounded-lg bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-[10px] text-slate-400"
                                  style={{ width: '56px', height: '56px' }}
                                >
                                  없음
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={handleTransferSurveysToRisk}
                className="w-full py-3.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-black text-sm shadow-md mb-3"
              >
                클라우드 저장하기 (위험성평가 등록 · {selectedSurveyIds.length}건)
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('survey_write')}
                  className="py-3 rounded-xl bg-slate-300 hover:bg-slate-400 text-slate-800 font-extrabold text-sm"
                >
                  ← 이전화면
                </button>
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  홈화면 →
                </button>
              </div>
            </div>
          )}

{/* ==================== PAGE 10: 위험성평가 (등록) ==================== */}
          {page === 'risk_register' && (
            <div>
              <DarkHeader
                title="위험성평가 (등록)"
                subtitle="장소·위험요인·현재안전보건조치 확대 입력 및 조치(전·후) 사진 등록을 지원합니다."
                rightAction={
                  <button
                    type="button"
                    onClick={handleDeleteSelectedDraftItems}
                    style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                    className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-md transition whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      선택삭제{selectedDraftItemIds.length > 0 ? `(${selectedDraftItemIds.length})` : ''}
                    </span>
                  </button>
                }
              />

              <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 mb-3">
                {/* 첫째줄: 위험성평가(결과)와 동일한 년 / 월 규격 */}
                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#0A3244] text-white font-bold text-xs shrink-0">
                    년
                  </span>
                  <input
                    type="number"
                    value={regDraft.year}
                    onChange={(e) => setRegDraft({ ...regDraft, year: Number(e.target.value) })}
                    className="w-16 border-2 border-slate-300 rounded-lg px-1.5 py-1 text-center font-bold text-xs bg-white"
                  />
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#0A3244] text-white font-bold text-xs shrink-0">
                    월
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={regDraft.startMonth}
                    onChange={(e) => setRegDraft({ ...regDraft, startMonth: Number(e.target.value) })}
                    className="w-11 border-2 border-slate-300 rounded-lg px-1 py-1 text-center font-bold text-xs bg-white"
                  />
                  <span className="font-bold">~</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={regDraft.endMonth}
                    onChange={(e) => setRegDraft({ ...regDraft, endMonth: Number(e.target.value) })}
                    className="w-11 border-2 border-slate-300 rounded-lg px-1 py-1 text-center font-bold text-xs bg-white"
                  />
                </div>

                {/* 둘째줄: 타이틀 + 제목 입력창 + 행 추가 버튼 */}
                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#0A3244] text-white font-bold text-xs shrink-0">
                    타이틀
                  </span>
                  <input
                    type="text"
                    value={regDraft.title}
                    onChange={(e) => setRegDraft({ ...regDraft, title: e.target.value })}
                    placeholder="제목 입력"
                    className="flex-1 min-w-0 border-2 border-slate-300 rounded-lg px-2.5 py-1.5 font-extrabold text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setRegDraft((prev) => ({
                        ...prev,
                        items: [
                          ...prev.items,
                          {
                            id: `draft-${Date.now()}`,
                            hazardType: '전도(넘어짐)',
                            customHazard: '',
                            location: '',
                            title: '',
                            currentMeasure: '',
                            beforeFreq: 1,
                            beforeSev: 1,
                            beforePhoto: '',
                            countermeasure: '',
                            dueDate: formatToday(),
                            manager: profile.position,
                            actionDate: '',
                            afterFreq: 1,
                            afterSev: 1,
                            afterPhoto: '',
                          },
                        ],
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-extrabold text-xs inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>행 추가</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-300 mb-4">
                <table className="w-full min-w-[1440px] text-xs border-collapse bg-white">
                  <thead>
                    <tr className="bg-[#0A3244] text-white text-center">
                      <th className="p-2 border border-slate-600 w-11">
                        <input
                          type="checkbox"
                          title="전체 선택"
                          checked={
                            regDraft.items.length > 0 &&
                            selectedDraftItemIds.length === regDraft.items.length
                          }
                          onChange={(e) =>
                            setSelectedDraftItemIds(
                              e.target.checked ? regDraft.items.map((it) => it.id) : []
                            )
                          }
                          className="w-4 h-4 accent-blue-500 cursor-pointer align-middle"
                        />
                      </th>
                      <th className="p-2 border border-slate-600 w-10">NO</th>
                      <th className="p-2 border border-slate-600 w-32">재해유형</th>
                      <th className="p-2 border border-slate-600 w-40">장소</th>
                      <th className="p-2 border border-slate-600 w-60">제목(위험요인)</th>
                      <th className="p-2 border border-slate-600 w-52">현재안전보건조치</th>
                      <th className="p-2 border border-slate-600 w-16">빈도</th>
                      <th className="p-2 border border-slate-600 w-16">강도</th>
                      <th className="p-2 border border-slate-600 w-14">등급</th>
                      <th className="p-2 border border-slate-600 w-24">조치(전) 사진</th>
                      <th className="p-2 border border-slate-600 w-56">개선대책 (AI생성)</th>
                      <th className="p-2 border border-slate-600 w-28">조치기한</th>
                      <th className="p-2 border border-slate-600 w-24">담당자</th>
                      <th className="p-2 border border-slate-600 w-28">조치일</th>
                      <th className="p-2 border border-slate-600 w-24">조치(후) 사진</th>
                      <th className="p-2 border border-slate-600 w-10">삭제</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regDraft.items.map((row, idx) => {
                      const updateRow = (field, value) =>
                        setRegDraft((prev) => ({
                          ...prev,
                          items: prev.items.map((it) =>
                            it.id === row.id ? { ...it, [field]: value } : it
                          ),
                        }));
                      const grade = calcGrade(row.beforeFreq, row.beforeSev);

                      return (
             <tr key={row.id} className="border-t border-slate-200 align-top">
                          <td className="p-2 border border-slate-200 text-center align-middle">
                            <input
                              type="checkbox"
                              checked={selectedDraftItemIds.includes(row.id)}
                              onChange={(e) =>
                                setSelectedDraftItemIds((prev) =>
                                  e.target.checked
                                    ? [...prev, row.id]
                                    : prev.filter((id) => id !== row.id)
                                )
                              }
                              className="w-4 h-4 accent-blue-600 cursor-pointer"
                            />
                          </td>
                          <td className="p-2 border border-slate-200 text-center font-bold">{idx + 1}</td>
                          <td className="p-1.5 border border-slate-200 space-y-1">
                            <select
                              value={row.hazardType}
                              onChange={(e) => updateRow('hazardType', e.target.value)}
                              className="w-full border border-slate-300 rounded-lg p-1.5 text-xs font-bold"
                            >
                              {HAZARD_TYPES.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                            {row.hazardType === '직접입력' && (
                              <input
                                type="text"
                                value={row.customHazard || ''}
                                onChange={(e) => updateRow('customHazard', e.target.value)}
                                placeholder="재해유형 입력"
                                className="w-full border border-sky-300 rounded-lg p-1.5 text-xs"
                              />
                            )}
                          </td>
                          <td className="p-1.5 border border-slate-200">
                            <textarea
                              rows={4}
                              value={row.location}
                              onChange={(e) => updateRow('location', e.target.value)}
                              placeholder="층 / 상세 위치"
                              className="w-full min-h-[96px] border border-slate-300 rounded-lg p-2 text-xs leading-relaxed resize-y outline-none focus:border-[#0A3244]"
                            />
                          </td>
                          <td className="p-1.5 border border-slate-200">
                            <textarea
                              rows={4}
                              value={row.title}
                              onChange={(e) => updateRow('title', e.target.value)}
                              placeholder="위험요인 제목을 상세히 입력"
                              className="w-full min-h-[96px] border border-slate-300 rounded-lg p-2 text-xs font-semibold leading-relaxed resize-y outline-none focus:border-[#0A3244]"
                            />
                          </td>
                          <td className="p-1.5 border border-slate-200">
                            <textarea
                              rows={4}
                              value={row.currentMeasure}
                              onChange={(e) => updateRow('currentMeasure', e.target.value)}
                              placeholder="현재 안전보건조치 내용"
                              className="w-full min-h-[96px] border border-slate-300 rounded-lg p-2 text-xs leading-relaxed resize-y outline-none focus:border-[#0A3244]"
                            />
                          </td>
                          <td className="p-1.5 border border-slate-200 text-center">
                            <select
                              value={row.beforeFreq}
                              onChange={(e) => updateRow('beforeFreq', Number(e.target.value))}
                              className="w-full border border-slate-300 rounded-lg p-1.5 text-center font-bold"
                            >
                              {[1, 2, 3].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5 border border-slate-200 text-center">
                            <select
                              value={row.beforeSev}
                              onChange={(e) => updateRow('beforeSev', Number(e.target.value))}
                              className="w-full border border-slate-300 rounded-lg p-1.5 text-center font-bold"
                            >
                              {[1, 2, 3].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5 border border-slate-200 text-center">
                            <span
                              className={`inline-block px-2 py-1 rounded-lg font-black ${
                                grade >= 6
                                  ? 'bg-red-100 text-red-700'
                                  : grade >= 4
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {grade}
                            </span>
                          </td>
                          <td className="p-1.5 border border-slate-200 text-center">
                            {row.beforePhoto && (
                              <div className="mb-1 relative inline-block">
                                <img
                                  src={row.beforePhoto}
                                  alt="조치전"
                                  onClick={() => setZoomPhoto(row.beforePhoto)}
                                  className="w-16 h-12 object-cover rounded border mx-auto cursor-pointer"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateRow('beforePhoto', '')}
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] leading-none"
                                >
                                  ×
                                </button>
                              </div>
                            )}
                            <label className="cursor-pointer inline-block px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold">
                              {row.beforePhoto ? '변경' : '전 사진'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  updateRow('beforePhoto', await compressImageFile(f));
                                  showToast('조치(전) 사진이 등록되었습니다.', 'success');
                                }}
                              />
                            </label>
                          </td>
                          <td className="p-1.5 border border-slate-200 space-y-1.5">
                            <textarea
                              rows={3}
                              value={row.countermeasure}
                              onChange={(e) => updateRow('countermeasure', e.target.value)}
                              className="w-full min-h-[72px] border border-slate-300 rounded-lg p-1.5 text-xs leading-snug resize-y"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updateRow('countermeasure', generateCountermeasureWithAI(row));
                                showToast('AI 개선대책이 생성되었습니다.', 'success');
                              }}
                              className="w-full py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-[#0A3244] font-extrabold text-[11px] inline-flex items-center justify-center gap-1"
                            >
                              <Sparkles className="w-3 h-3 text-blue-600" />
                              <span>AI 개선대책 생성</span>
                            </button>
                          </td>
                          <td className="p-1.5 border border-slate-200">
                            <input
                              type="date"
                              value={row.dueDate}
                              onChange={(e) => updateRow('dueDate', e.target.value)}
                              className="w-full border border-slate-300 rounded-lg p-1.5 text-[11px]"
                            />
                          </td>
                          <td className="p-1.5 border border-slate-200">
                            <input
                              type="text"
                              value={row.manager}
                              onChange={(e) => updateRow('manager', e.target.value)}
                              className="w-full border border-slate-300 rounded-lg p-1.5 text-xs text-center"
                            />
                          </td>
                          <td className="p-1.5 border border-slate-200">
                            <input
                              type="date"
                              value={row.actionDate}
                              onChange={(e) => updateRow('actionDate', e.target.value)}
                              className="w-full border border-slate-300 rounded-lg p-1.5 text-[11px]"
                            />
                          </td>
                          <td className="p-1.5 border border-slate-200 text-center">
                            {row.afterPhoto && (
                              <div className="mb-1 relative inline-block">
                                <img
                                  src={row.afterPhoto}
                                  alt="조치후"
                                  onClick={() => setZoomPhoto(row.afterPhoto)}
                                  className="w-16 h-12 object-cover rounded border mx-auto cursor-pointer"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateRow('afterPhoto', '')}
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] leading-none"
                                >
                                  ×
                                </button>
                              </div>
                            )}
                            <label className="cursor-pointer inline-block px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 text-[10px] font-bold">
                              {row.afterPhoto ? '변경' : '후 사진'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  updateRow('afterPhoto', await compressImageFile(f));
                                  showToast('조치(후) 사진이 등록되었습니다.', 'success');
                                }}
                              />
                            </label>
                          </td>
                          <td className="p-1.5 border border-slate-200 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setRegDraft((prev) => ({
                                  ...prev,
                                  items: prev.items.filter((it) => it.id !== row.id),
                               }));
                                setSelectedDraftItemIds((prev) =>
                                  prev.filter((id) => id !== row.id)
                                );
                              }}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={handleSaveAssessmentDraft}
                className="w-full py-3.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-black text-base shadow-md mb-3"
              >
                클라우드 저장하기
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 홈화면
                </button>
                <button
                  type="button"
                  onClick={() => setPage('risk_results')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  결과보기 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 12: 위험성평가 (결과 목록 + 결재하기 버튼) ==================== */}
          {page === 'risk_results' && (
            <div>
              <DarkHeader
                title="위험성평가 (결과)"
                rightAction={
                  <button
                    type="button"
                    onClick={handleDeleteSelectedAssessment}
                    className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm transition whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>선택삭제</span>
                  </button>
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#0A3244] text-white font-bold text-xs">년</span>
                  <input
                    type="number"
                    value={filterYear}
                    onChange={(e) => setFilterYear(Number(e.target.value))}
                    className="w-16 border-2 border-slate-300 rounded-lg px-1.5 py-1 text-center font-bold text-xs"
                  />
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#0A3244] text-white font-bold text-xs">월</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={filterStartMonth}
                    onChange={(e) => setFilterStartMonth(Number(e.target.value))}
                    className="w-11 border-2 border-slate-300 rounded-lg px-1 py-1 text-center font-bold text-xs"
                  />
                  <span className="font-bold">~</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={filterEndMonth}
                    onChange={(e) => setFilterEndMonth(Number(e.target.value))}
                    className="w-11 border-2 border-slate-300 rounded-lg px-1 py-1 text-center font-bold text-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!activeAssessment) {
                      showToast('결재할 위험성평가 문서를 먼저 선택해주세요.', 'error');
                      return;
                    }
                    setShowApprovalModal(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>결재하기</span>
                </button>
              </div>

              <div className="grid grid-cols-12 gap-1.5 text-center text-xs font-extrabold text-white mb-2">
                <div className="col-span-2 bg-[#0A3244] py-2 rounded-lg">선택</div>
                <div className="col-span-6 bg-[#0A3244] py-2 rounded-lg">타이틀 (클릭 시 수정)</div>
                <div className="col-span-2 bg-[#0A3244] py-2 rounded-lg">건수</div>
                <div className="col-span-2 bg-[#0A3244] py-2 rounded-lg">조치율</div>
              </div>

              <div className="space-y-2 mb-5">
                {filteredAssessments.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 border-2 border-dashed rounded-xl">
                    해당 기간의 위험성평가 결과가 없습니다.
                  </div>
                ) : (
                  filteredAssessments.map((asmt) => {
                    const selected = activeAssessment?.id === asmt.id;
                    return (
                      <div key={asmt.id} className="grid grid-cols-12 gap-1.5 items-stretch text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveAssessmentId(asmt.id)}
                          className={`col-span-2 rounded-xl border-2 font-black text-base flex items-center justify-center ${
                            selected
                              ? 'border-[#253BFF] text-[#253BFF] bg-blue-50'
                              : 'border-slate-300 text-transparent hover:border-slate-400'
                          }`}
                        >
                          V
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAssessmentId(asmt.id);
                            setPage('risk_detail');
                          }}
                          className="col-span-6 rounded-xl border-2 border-slate-300 hover:border-[#0A3244] px-2.5 py-2.5 text-left font-bold text-slate-800 truncate"
                        >
                          {asmt.title}
                        </button>
                        <div className="col-span-2 rounded-xl border-2 border-slate-300 flex items-center justify-center font-black text-blue-600">
                          {asmt.items.length}
                        </div>
                        <div className="col-span-2 rounded-xl border-2 border-slate-300 flex items-center justify-center font-black text-red-600">
                          {calcActionRate(asmt.items)}%
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 mb-3">
                <button
                  type="button"
                  onClick={handleShareHtml}
                  className="py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-xs inline-flex items-center justify-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>공유(.html)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>html (다운)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage('print_share')}
                  className="py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-black font-extrabold text-xs inline-flex items-center justify-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>인쇄</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 이전
                </button>
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  홈화면 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 13: 위험성평가 결과 상세 (인라인 수정) ==================== */}
          {page === 'risk_detail' && activeAssessment && (
            <div>
              <DarkHeader
                title="위험성평가 (결과 상세 수정)"
                subtitle="타이틀 항목 안에서 모든 내용을 실시간 수정하고 조치율을 자동 반영할 수 있습니다."
                showHomeBtn
                onGoHome={() => setPage('menu')}
              />

              <div className="grid grid-cols-12 gap-2 mb-3 text-center">
                <div className="col-span-8">
                  <div className="bg-[#0A3244] text-white text-xs font-bold py-1 rounded-t-lg">타이틀</div>
                  <input
                    type="text"
                    value={activeAssessment.title}
                    onChange={(e) =>
                      updateActiveAssessment((a) => ({ ...a, title: e.target.value }))
                    }
                    className="w-full border-2 border-slate-300 rounded-b-lg px-2 py-1.5 text-center font-extrabold text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <div className="bg-[#0A3244] text-white text-xs font-bold py-1 rounded-t-lg">건수</div>
                  <div className="border-2 border-slate-300 rounded-b-lg py-1.5 font-black text-blue-600 text-sm">
                    {activeAssessment.items.length}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="bg-[#0A3244] text-white text-xs font-bold py-1 rounded-t-lg">조치율</div>
                  <div className="border-2 border-slate-300 rounded-b-lg py-1.5 font-black text-red-600 text-sm">
                    {calcActionRate(activeAssessment.items)}%
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-300 mb-4">
                <table className="w-full min-w-[1150px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0A3244] text-white text-center">
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-9">NO</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-28">재해유형</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-32">장소</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-48">제목(위험요인)</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-40">현재안전보건조치</th>
                      <th colSpan={3} className="p-1 border border-slate-600 bg-blue-600">조치 (전)</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-48">개선대책</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-24">조치기한</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-20">담당자</th>
                      <th rowSpan={2} className="p-1.5 border border-slate-600 w-24">조치일</th>
                      <th colSpan={3} className="p-1 border border-slate-600 bg-blue-600">조치 (후)</th>
                    </tr>
                    <tr className="bg-blue-500 text-white text-center">
                      <th className="p-1 border border-slate-600 w-10">빈도</th>
                      <th className="p-1 border border-slate-600 w-10">강도</th>
                      <th className="p-1 border border-slate-600 w-10">등급</th>
                      <th className="p-1 border border-slate-600 w-10">빈도</th>
                      <th className="p-1 border border-slate-600 w-10">강도</th>
                      <th className="p-1 border border-slate-600 w-10">등급</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeAssessment.items.map((it, idx) => (
                      <tr key={it.id} className="border-t border-slate-200 text-center">
                        <td className="p-1.5 border border-slate-200 font-bold">{idx + 1}</td>
                        <td className="p-1 border border-slate-200">
                          <input
                            type="text"
                            value={it.hazardType === '직접입력' ? it.customHazard : it.hazardType}
                            onChange={(e) => {
                              updateActiveItemField(it.id, 'hazardType', e.target.value);
                              updateActiveItemField(it.id, 'customHazard', e.target.value);
                            }}
                            className="w-full border border-slate-200 rounded p-1 text-center"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <input
                            type="text"
                            value={it.location}
                            onChange={(e) => updateActiveItemField(it.id, 'location', e.target.value)}
                            className="w-full border border-slate-200 rounded p-1"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <textarea
                            rows={2}
                            value={it.title}
                            onChange={(e) => updateActiveItemField(it.id, 'title', e.target.value)}
                            className="w-full border border-slate-200 rounded p-1"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <textarea
                            rows={2}
                            value={it.currentMeasure}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'currentMeasure', e.target.value)
                            }
                            className="w-full border border-slate-200 rounded p-1"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <select
                            value={it.beforeFreq}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'beforeFreq', Number(e.target.value))
                            }
                            className="border rounded p-0.5 font-bold"
                          >
                            {[1, 2, 3].map((n) => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1 border border-slate-200">
                          <select
                            value={it.beforeSev}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'beforeSev', Number(e.target.value))
                            }
                            className="border rounded p-0.5 font-bold"
                          >
                            {[1, 2, 3].map((n) => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1 border border-slate-200 font-black text-red-600">
                          {calcGrade(it.beforeFreq, it.beforeSev)}
                        </td>
                        <td className="p-1 border border-slate-200">
                          <textarea
                            rows={2}
                            value={it.countermeasure}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'countermeasure', e.target.value)
                            }
                            className="w-full border border-slate-200 rounded p-1"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <input
                            type="date"
                            value={it.dueDate}
                            onChange={(e) => updateActiveItemField(it.id, 'dueDate', e.target.value)}
                            className="w-full border border-slate-200 rounded p-0.5 text-[10px]"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <input
                            type="text"
                            value={it.manager}
                            onChange={(e) => updateActiveItemField(it.id, 'manager', e.target.value)}
                            className="w-full border border-slate-200 rounded p-1 text-center"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <input
                            type="date"
                            value={it.actionDate}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'actionDate', e.target.value)
                            }
                            className="w-full border border-slate-200 rounded p-0.5 text-[10px]"
                          />
                        </td>
                        <td className="p-1 border border-slate-200">
                          <select
                            value={it.afterFreq}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'afterFreq', Number(e.target.value))
                            }
                            className="border rounded p-0.5 font-bold"
                          >
                            {[1, 2, 3].map((n) => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1 border border-slate-200">
                          <select
                            value={it.afterSev}
                            onChange={(e) =>
                              updateActiveItemField(it.id, 'afterSev', Number(e.target.value))
                            }
                            className="border rounded p-0.5 font-bold"
                          >
                            {[1, 2, 3].map((n) => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1 border border-slate-200 font-black text-emerald-700">
                          {calcGrade(it.afterFreq, it.afterSev)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-3">
                <button
                  type="button"
                  onClick={handleShareHtml}
                  className="py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-xs"
                >
                  공유(.html)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs"
                >
                  html (다운)
                </button>
                <button
                  type="button"
                  onClick={() => setPage('print_share')}
                  className="py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-black font-extrabold text-xs"
                >
                  인쇄 미리보기
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('risk_results')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 결과 목록
                </button>
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  홈화면 →
                </button>
              </div>
            </div>
          )}

{/* ==================== PAGE 13-2: 출력/공유 선택하기 ==================== */}
          {page === 'print_select' && (
            <div>
              <DarkHeader
                title="선택하기"
                subtitle="결재선 지정 및 A4 인쇄할 위험성평가 문서를 선택하세요."
                rightAction={
                  <button
                    type="button"
                    onClick={handleDeleteSelectedAssessment}
                    style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                    className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm transition whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>선택삭제</span>
                  </button>
                }
              />

              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="rounded-xl bg-[#0A3244] text-white font-extrabold text-xs flex items-center justify-between px-1.5 py-2">
                  <button
                    type="button"
                    onClick={() => setFilterYear((y) => y - 1)}
                    className="p-1 rounded-lg hover:bg-white/15 active:scale-95 transition"
                    aria-label="이전 연도"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-black tracking-tight">{filterYear}</span>
                  <button
                    type="button"
                    onClick={() => setFilterYear((y) => y + 1)}
                    className="p-1 rounded-lg hover:bg-white/15 active:scale-95 transition"
                    aria-label="다음 연도"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPage('approval_line')}
                  className="py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-extrabold text-sm"
                >
                  결재
                </button>
                <button
                  type="button"
                  onClick={() => setPage('print_share')}
                  className="py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-sm"
                >
                  인쇄
                </button>
              </div>

              <div className="space-y-2 mb-4">
                {assessments.filter((a) => Number(a.year) === Number(filterYear)).length === 0 && (
                  <div className="p-6 text-center text-xs text-slate-400 border-2 border-dashed rounded-xl">
                    {filterYear}년 위험성평가 문서가 없습니다.
                  </div>
                )}
                {assessments
                  .filter((a) => Number(a.year) === Number(filterYear))
                  .map((asmt) => {
                  const selected = activeAssessment?.id === asmt.id;
                  return (
                    <div key={asmt.id} className="grid grid-cols-12 gap-1.5 items-stretch text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveAssessmentId(asmt.id)}
                        className={`col-span-2 rounded-xl border-2 font-black text-base ${
                          selected ? 'border-[#253BFF] text-[#253BFF] bg-blue-50' : 'border-slate-300 text-transparent'
                        }`}
                      >
                        V
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAssessmentId(asmt.id);
                          setPage('approval_line');
                        }}
                        className="col-span-6 rounded-xl border-2 border-slate-300 px-2.5 py-2.5 text-left font-bold truncate hover:border-[#0A3244]"
                      >
                        {asmt.title}
                      </button>
                      <div className="col-span-2 rounded-xl border-2 border-slate-300 flex items-center justify-center font-black text-blue-600">
                        {asmt.items.length}
                      </div>
                      <div className="col-span-2 rounded-xl border-2 border-slate-300 flex items-center justify-center font-black text-red-600">
                        {calcActionRate(asmt.items)}%
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 이전
                </button>
                <button
                  type="button"
                  onClick={() => setPage('approval_line')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  결재선 지정 →
                </button>
              </div>
            </div>
          )}

          {/* ==================== PAGE 14: 결재선 지정 (좌측 상하 3줄 배치) ==================== */}
          {page === 'approval_line' && activeAssessment && (
            <div>
              <DarkHeader
                title="결재선 지정"
                subtitle={`대상 문서: ${activeAssessment.title} (드래그 또는 버튼으로 지정)`}
                showHomeBtn
                onGoHome={() => setPage('menu')}
              />

              <div className="grid grid-cols-12 gap-3 mb-4">
                {/* 좌측: 성명 검색 + 3줄 상하 카드 (1줄: 성명/직책, 2줄: +결재, 3줄: +참조) */}
                <div className="col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-2.5">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="px-2.5 py-1.5 rounded-lg bg-[#0A3244] text-white font-bold text-xs shrink-0">
                      성명
                    </span>
                    <input
                      type="text"
                      value={staffSearch}
                      onChange={(e) => setStaffSearch(e.target.value)}
                      placeholder="성명 / 직책"
                      className="w-full min-w-0 border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white outline-none"
                    />
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                    {(currentBranchUsers.length > 0 ? currentBranchUsers : branchUsers)
                      .filter(
                        (s) =>
                          !staffSearch.trim() ||
                          s.name.includes(staffSearch.trim()) ||
                          s.position.includes(staffSearch.trim()) ||
                          s.dept.includes(staffSearch.trim())
                      )
                      .map((staff) => (
                        <div
                          key={staff.id}
                          draggable
                          onDragStart={() => setDraggingStaff(staff)}
                          className="bg-white border border-slate-200 hover:border-blue-400 rounded-xl p-2.5 flex flex-col gap-1.5 cursor-grab shadow-sm"
                        >
                          {/* 1째줄: 성명 / 직책 */}
                          <div className="text-center pb-1 border-b border-slate-100">
                            <div className="text-xs font-extrabold text-slate-900">
                              {staff.name}{' '}
                              <span className="text-blue-700 font-bold">/ {staff.position}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {staff.branchName} · {staff.dept}
                            </div>
                          </div>
                          {/* 2째줄: +결재 */}
                          <button
                            type="button"
                            onClick={() => addApprovalMember('approvers', staff)}
                            className="w-full py-1.5 rounded-lg bg-[#0A3244] hover:bg-slate-800 text-white text-xs font-extrabold"
                          >
                            +결재
                          </button>
                          {/* 3째줄: +참조 */}
                          <button
                            type="button"
                            onClick={() => addApprovalMember('referrers', staff)}
                            className="w-full py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-extrabold"
                          >
                            +참조
                          </button>
                        </div>
                      ))}
                  </div>
                </div>

                {/* 우측: 결재자 / 참조자 드롭존 */}
                <div className="col-span-7 space-y-3">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggingStaff) {
                        addApprovalMember('approvers', draggingStaff);
                        setDraggingStaff(null);
                      }
                    }}
                    className="bg-white border-2 border-slate-200 rounded-2xl p-2.5"
                  >
                    <div className="bg-[#0A3244] text-white font-extrabold text-xs text-center py-2 rounded-xl mb-1.5">
                      결재자 (최대 3명)
                    </div>
                    <p className="text-[10px] text-slate-400 text-center mb-2">
                      드래그하거나 좌측 [+결재] 버튼으로 추가
                    </p>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-[#0A3244] text-white text-center">
                          <th className="p-1.5">NO</th>
                          <th className="p-1.5">성명</th>
                          <th className="p-1.5">직책</th>
                          <th className="p-1.5 bg-red-600">삭제</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(activeAssessment.approvers || []).map((ap, i) => (
                          <tr key={ap.id} className="border-t border-slate-200 text-center">
                            <td className="p-1.5 font-bold">{i + 1}</td>
                            <td className="p-1.5 font-extrabold">{ap.name}</td>
                            <td className="p-1.5">{ap.position}</td>
                            <td className="p-1">
                              <button
                                type="button"
                                onClick={() => removeApprovalMember('approvers', ap.id)}
                                className="px-2 py-0.5 rounded bg-rose-50 text-red-600 font-bold"
                              >
                                삭제
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggingStaff) {
                        addApprovalMember('referrers', draggingStaff);
                        setDraggingStaff(null);
                      }
                    }}
                    className="bg-white border-2 border-slate-200 rounded-2xl p-2.5"
                  >
                    <div className="bg-[#0A3244] text-white font-extrabold text-xs text-center py-2 rounded-xl mb-1.5">
                      참조자
                    </div>
                    <p className="text-[10px] text-slate-400 text-center mb-2">
                      드래그하거나 좌측 [+참조] 버튼으로 추가
                    </p>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-[#0A3244] text-white text-center">
                          <th className="p-1.5">NO</th>
                          <th className="p-1.5">성명</th>
                          <th className="p-1.5">직책</th>
                          <th className="p-1.5 bg-red-600">삭제</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(activeAssessment.referrers || []).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-3 text-center text-slate-400">
                              지정된 참조자가 없습니다.
                            </td>
                          </tr>
                        ) : (
                          (activeAssessment.referrers || []).map((rf, i) => (
                            <tr key={rf.id} className="border-t border-slate-200 text-center">
                              <td className="p-1.5 font-bold">{i + 1}</td>
                              <td className="p-1.5 font-extrabold">{rf.name}</td>
                              <td className="p-1.5">{rf.position}</td>
                              <td className="p-1">
                                <button
                                  type="button"
                                  onClick={() => removeApprovalMember('referrers', rf.id)}
                                  className="px-2 py-0.5 rounded bg-rose-50 text-red-600 font-bold"
                                >
                                  삭제
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPage('print_select')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 이전
                </button>
                <button
                  type="button"
                  onClick={() => setPage('print_share')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  인쇄/공유 미리보기 →
                </button>
              </div>
            </div>
          )}

{/* ==================== PAGE 15: 인쇄 / 공유 (전체 셀 직접수정 + 조치 전·후 사진) ==================== */}
          {page === 'print_share' && activeAssessment && (
            <div>
              <div className="no-print">
                <DarkHeader
                  title="인쇄 / 공유"
                  subtitle="A4 (횡) 2페이지 출력 · 모든 셀 텍스트 직접수정, 전자서명, 조치(전·후) 사진 등록 가능"
                  rightAction={
                    <button
                      type="button"
                      onClick={handleRequestApproval}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-[#0A3244] text-[11px] font-black inline-flex items-center gap-1 shadow-sm transition whitespace-nowrap"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>결재요청</span>
                    </button>
                  }
                />
              </div>

              {/* 1페이지: 결재란 + 위험성평가표 */}
              <div>
                <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
                  <div>
                    <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 text-[#0A3244] mb-1 no-print">
                      1페이지 - 위험성평가표 (A4 횡 · 모든 셀 직접 수정 가능)
                    </span>
                    <h2 className="text-xl font-black text-[#0A3244]">{activeAssessment.title}</h2>
                    <p className="text-xs text-slate-600">
                      지점: [{profile.branchCode}] {profile.branch} | 작성자: {activeAssessment.author} | 조치율:{' '}
                      {calcActionRate(activeAssessment.items)}%
                    </p>
                  </div>

                  {/* 결재란 (클릭 시 등록 서명 날인/취소) */}
                  <table className="border-collapse text-[11px] bg-white">
                    <thead>
                      <tr className="bg-slate-100 text-center">
                        {(activeAssessment.approvers || []).slice(0, 3).map((ap, i) => (
                          <th key={ap.id} className="border border-slate-400 px-3 py-1 font-bold">
                            {i === 0 ? '1차 결재자' : i === 1 ? '2차 결재자' : '최종 결재자'}
                          </th>
                        ))}
                      </tr>
                      <tr className="bg-slate-50 text-center">
                        {(activeAssessment.approvers || []).slice(0, 3).map((ap) => (
                          <th key={ap.id} className="border border-slate-400 px-3 py-0.5 font-semibold">
                            {ap.position}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="text-center">
                        {(activeAssessment.approvers || []).slice(0, 3).map((ap) => {
                          const sigImg = ap.signatureImg || savedSignatures[getSignatureKey(ap)] || '';
                          return (
                            <td
                              key={ap.id}
                              onClick={() => toggleApproverSignature(ap.id)}
                              title="클릭하여 전자서명 날인/취소"
                              className="border border-slate-400 px-2 py-2 min-w-[92px] h-[54px] cursor-pointer hover:bg-blue-50"
                            >
                              {ap.signed ? (
                                sigImg ? (
                                  <div className="flex flex-col items-center">
                                    <img
                                      src={sigImg}
                                      alt={`${ap.name} 서명`}
                                      className="max-h-9 max-w-[80px] object-contain"
                                    />
                                    <span className="text-[9px] font-bold text-slate-700 leading-none mt-0.5">
                                      {ap.name}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded border-2 border-red-600 text-red-600 font-black">
                                    {ap.name} (인)
                                  </span>
                                )
                              ) : (
                                <span className="text-slate-400">(서명 클릭)</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      <tr className="text-center text-[9px] text-slate-600">
                        {(activeAssessment.approvers || []).slice(0, 3).map((ap) => (
                          <td key={ap.id} className="border border-slate-400 px-1.5 py-0.5">
                            {ap.signedAt || '-'}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="overflow-x-auto print-overflow-visible">
                  {/* 상단 메타 행: 타이틀·작업기간·작성일·작성자 가로 표시 보장 */}
                  <table className="w-full min-w-[1040px] print-table text-[11px] border-collapse bg-white">
                    <tbody>
                      <tr className="text-center align-middle">
                        <th className="bg-[#0A3244] text-white border border-slate-500 px-2.5 py-2 font-bold whitespace-nowrap w-[8%]">
                          타이틀
                        </th>
                        <td className="border border-slate-400 p-1 font-bold w-[28%]">
                          <AutoResizeCellTextarea
                            value={activeAssessment.title || ''}
                            onChange={(val) =>
                              updateActiveAssessment((a) => ({ ...a, title: val }))
                            }
                            align="center"
                            className="font-bold text-slate-900"
                          />
                        </td>
                        <th className="bg-[#0A3244] text-white border border-slate-500 px-2.5 py-2 font-bold whitespace-nowrap w-[8%]">
                          작업기간
                        </th>
                        <td className="border border-slate-400 p-1 w-[14%]">
                          <AutoResizeCellTextarea
                            value={activeAssessment.workPeriod || ''}
                            onChange={(val) =>
                              updateActiveAssessment((a) => ({ ...a, workPeriod: val }))
                            }
                            align="center"
                          />
                        </td>
                        <th className="bg-[#0A3244] text-white border border-slate-500 px-2.5 py-2 font-bold whitespace-nowrap w-[8%]">
                          작성일
                        </th>
                        <td className="border border-slate-400 p-1 w-[16%]">
                          <AutoResizeCellTextarea
                            value={activeAssessment.createdAt || ''}
                            onChange={(val) =>
                              updateActiveAssessment((a) => ({ ...a, createdAt: val }))
                            }
                            align="center"
                          />
                        </td>
                        <th className="bg-[#0A3244] text-white border border-slate-500 px-2.5 py-2 font-bold whitespace-nowrap w-[8%]">
                          작성자
                        </th>
                        <td className="border border-slate-400 p-1 font-bold w-[10%]">
                          <AutoResizeCellTextarea
                            value={activeAssessment.author || ''}
                            onChange={(val) =>
                              updateActiveAssessment((a) => ({ ...a, author: val }))
                            }
                            align="center"
                            className="font-bold text-slate-900"
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* 1페이지 본문 위험성평가표 (조치일 열 제거 · 전 셀 자동 높이 확장) */}
                  <table className="w-full min-w-[1040px] print-table text-[11px] border-collapse bg-white -mt-[1px]">
                    <thead>
                      <tr className="bg-[#0A3244] text-white text-center">
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-9 whitespace-nowrap">NO</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-24 whitespace-nowrap">재해유형</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-28 whitespace-nowrap">장소</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-48">제목(위험요인)</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-44">현재안전보건조치</th>
                        <th colSpan={3} className="border border-slate-500 p-1 bg-blue-600 whitespace-nowrap">조치 (전)</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-48">개선대책</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-28 whitespace-nowrap">조치기한</th>
                        <th rowSpan={2} className="border border-slate-500 p-1.5 w-20 whitespace-nowrap">담당자</th>
                        <th colSpan={3} className="border border-slate-500 p-1 bg-blue-600 whitespace-nowrap">조치 (후)</th>
                      </tr>
                      <tr className="bg-blue-500 text-white text-center">
                        <th className="border border-slate-500 p-1 w-12 whitespace-nowrap">빈도</th>
                        <th className="border border-slate-500 p-1 w-12 whitespace-nowrap">강도</th>
                        <th className="border border-slate-500 p-1 w-10 whitespace-nowrap">등급</th>
                        <th className="border border-slate-500 p-1 w-12 whitespace-nowrap">빈도</th>
                        <th className="border border-slate-500 p-1 w-12 whitespace-nowrap">강도</th>
                        <th className="border border-slate-500 p-1 w-10 whitespace-nowrap">등급</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeAssessment.items.map((item, idx) => (
                        <tr key={item.id} className="text-center align-middle">
                          <td className="border border-slate-400 p-1.5 font-bold">{idx + 1}</td>
                          <td className="border border-slate-400 p-1">
                            <AutoResizeCellTextarea
                              value={item.hazardType === '직접입력' ? item.customHazard || '' : item.hazardType || ''}
                              onChange={(val) => {
                                updateActiveItemField(item.id, 'hazardType', val);
                                updateActiveItemField(item.id, 'customHazard', val);
                              }}
                              align="center"
                            />
                          </td>
                          <td className="border border-slate-400 p-1">
                            <AutoResizeCellTextarea
                              value={item.location || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'location', val)}
                              align="center"
                            />
                          </td>
                          <td className="border border-slate-400 p-1 text-left">
                            <AutoResizeCellTextarea
                              value={item.title || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'title', val)}
                              align="left"
                              className="font-semibold text-slate-900"
                            />
                          </td>
                          <td className="border border-slate-400 p-1 text-left">
                            <AutoResizeCellTextarea
                              value={item.currentMeasure || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'currentMeasure', val)}
                              align="left"
                            />
                          </td>
                          <td className="border border-slate-400 p-1">
                            <select
                              value={item.beforeFreq || 1}
                              onChange={(e) => updateActiveItemField(item.id, 'beforeFreq', Number(e.target.value))}
                              className="no-print w-full text-center font-bold bg-sky-50/40 rounded py-0.5 px-0 text-[11px]"
                            >
                              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                            <div className="print-only font-bold">{item.beforeFreq || 1}</div>
                          </td>
                          <td className="border border-slate-400 p-1">
                            <select
                              value={item.beforeSev || 1}
                              onChange={(e) => updateActiveItemField(item.id, 'beforeSev', Number(e.target.value))}
                              className="no-print w-full text-center font-bold bg-sky-50/40 rounded py-0.5 px-0 text-[11px]"
                            >
                              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                            <div className="print-only font-bold">{item.beforeSev || 1}</div>
                          </td>
                          <td className="border border-slate-400 p-1 font-bold text-red-600">
                            {calcGrade(item.beforeFreq, item.beforeSev)}
                          </td>
                          <td className="border border-slate-400 p-1 text-left">
                            <AutoResizeCellTextarea
                              value={item.countermeasure || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'countermeasure', val)}
                              align="left"
                            />
                          </td>
                          <td className="border border-slate-400 p-1 whitespace-nowrap">
                            <input
                              type="date"
                              value={item.dueDate || ''}
                              onChange={(e) => updateActiveItemField(item.id, 'dueDate', e.target.value)}
                              className="no-print w-full text-center text-[10px] bg-sky-50/40 rounded p-0.5"
                            />
                            <div className="print-only text-[10px] whitespace-nowrap">{item.dueDate || '-'}</div>
                          </td>
                          <td className="border border-slate-400 p-1">
                            <AutoResizeCellTextarea
                              value={item.manager || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'manager', val)}
                              align="center"
                            />
                          </td>
                          <td className="border border-slate-400 p-1">
                            <select
                              value={item.afterFreq || 1}
                              onChange={(e) => updateActiveItemField(item.id, 'afterFreq', Number(e.target.value))}
                              className="no-print w-full text-center font-bold bg-sky-50/40 rounded py-0.5 px-0 text-[11px]"
                            >
                              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                            <div className="print-only font-bold">{item.afterFreq || 1}</div>
                          </td>
                          <td className="border border-slate-400 p-1">
                            <select
                              value={item.afterSev || 1}
                              onChange={(e) => updateActiveItemField(item.id, 'afterSev', Number(e.target.value))}
                              className="no-print w-full text-center font-bold bg-sky-50/40 rounded py-0.5 px-0 text-[11px]"
                            >
                              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                            <div className="print-only font-bold">{item.afterSev || 1}</div>
                          </td>
                          <td className="border border-slate-400 p-1 font-bold text-emerald-700">
                            {calcGrade(item.afterFreq, item.afterSev)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2페이지: 위험성평가 점검 (모든 셀 직접 수정 + 조치 전/후 사진 등록) */}
              <div className="mt-8 print-page-break">
                <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 mb-1.5 no-print">
                  2페이지 - 위험성평가 점검 (텍스트 직접수정 · 조치 전·후 사진 등록)
                </span>
                <div className="bg-[#0A3244] text-white text-center font-extrabold py-2 text-sm">
                  위험성평가 점검
                </div>
                <div className="overflow-x-auto print-overflow-visible">
                  <table className="w-full min-w-[900px] print-table text-xs border-collapse bg-white">
                    <thead>
                      <tr className="bg-slate-200 text-slate-900 text-center font-extrabold">
                        <th className="border border-slate-400 p-2 w-10 whitespace-nowrap">NO</th>
                        <th className="border border-slate-400 p-2">위험요인</th>
                        <th className="border border-slate-400 p-2">조치사항</th>
                        <th className="border border-slate-400 p-2 w-28 whitespace-nowrap">조치일</th>
                        <th className="border border-slate-400 p-2 w-24 whitespace-nowrap">담당자</th>
                        <th className="border border-slate-400 p-2 w-20 whitespace-nowrap">조치상태</th>
                        <th className="border border-slate-400 p-2 w-44 whitespace-nowrap">조치(전) 사진</th>
                        <th className="border border-slate-400 p-2 w-44 whitespace-nowrap">조치(후) 사진</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeAssessment.items.map((item, idx) => (
                        <tr key={item.id} className="text-center align-middle">
                          <td className="border border-slate-400 p-2 font-bold">{idx + 1}</td>
                          <td className="border border-slate-400 p-1.5 text-left">
                            <AutoResizeCellTextarea
                              value={item.title || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'title', val)}
                              align="left"
                              className="font-semibold text-slate-900"
                            />
                          </td>
                          <td className="border border-slate-400 p-1.5 text-left">
                            <AutoResizeCellTextarea
                              value={item.countermeasure || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'countermeasure', val)}
                              align="left"
                            />
                          </td>
                          <td className="border border-slate-400 p-1.5 whitespace-nowrap">
                            <input
                              type="date"
                              value={item.actionDate || ''}
                              onChange={(e) => updateActiveItemField(item.id, 'actionDate', e.target.value)}
                              className="no-print w-full text-center text-[11px] bg-sky-50/40 rounded p-1"
                            />
                            <div className="print-only text-[11px] whitespace-nowrap">{item.actionDate || '-'}</div>
                          </td>
                          <td className="border border-slate-400 p-1.5">
                            <AutoResizeCellTextarea
                              value={item.manager || ''}
                              onChange={(val) => updateActiveItemField(item.id, 'manager', val)}
                              align="center"
                            />
                          </td>
                          <td className="border border-slate-400 p-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveItemField(
                                  item.id,
                                  'actionDate',
                                  item.actionDate ? '' : formatToday()
                                )
                              }
                              className={`inline-block px-2 py-0.5 rounded font-bold text-[11px] ${
                                item.actionDate
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.actionDate ? '조치완료' : '진행중'}
                            </button>
                          </td>
                          <td className="border border-slate-400 p-2">
                            {item.beforePhoto ? (
                              <img
                                src={item.beforePhoto}
                                alt="조치전"
                                onClick={() => setZoomPhoto(item.beforePhoto)}
                                className="w-36 h-24 object-contain mx-auto rounded border cursor-pointer mb-1.5"
                              />
                            ) : (
                              <span className="text-slate-400 text-[11px] block mb-1.5">사진 없음</span>
                            )}
                            <div className="flex items-center justify-center gap-1 no-print">
                              <label className="cursor-pointer px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold inline-flex items-center gap-1">
                                <Camera className="w-3 h-3" />
                                <span>{item.beforePhoto ? '변경' : '전 사진 등록'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    updateActiveItemField(item.id, 'beforePhoto', await compressImageFile(f));
                                    showToast('조치(전) 사진이 등록되었습니다.', 'success');
                                  }}
                                />
                              </label>
                              {item.beforePhoto && (
                                <button
                                  type="button"
                                  onClick={() => updateActiveItemField(item.id, 'beforePhoto', '')}
                                  className="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-red-100 text-red-600 border border-slate-300 text-[10px] font-bold"
                                >
                                  삭제
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="border border-slate-400 p-2">
                            {item.afterPhoto ? (
                              <img
                                src={item.afterPhoto}
                                alt="조치후"
                                onClick={() => setZoomPhoto(item.afterPhoto)}
                                className="w-36 h-24 object-contain mx-auto rounded border cursor-pointer mb-1.5"
                              />
                            ) : (
                              <span className="text-slate-400 text-[11px] block mb-1.5">사진 없음</span>
                            )}
                            <div className="flex items-center justify-center gap-1 no-print">
                              <label className="cursor-pointer px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                                <Camera className="w-3 h-3" />
                                <span>{item.afterPhoto ? '변경' : '후 사진 등록'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    updateActiveItemField(item.id, 'afterPhoto', await compressImageFile(f));
                                    showToast('조치(후) 사진이 등록되었습니다.', 'success');
                                  }}
                                />
                              </label>
                              {item.afterPhoto && (
                                <button
                                  type="button"
                                  onClick={() => updateActiveItemField(item.id, 'afterPhoto', '')}
                                  className="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-red-100 text-red-600 border border-slate-300 text-[10px] font-bold"
                                >
                                  삭제
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-5 mb-3 no-print">
                <button
                  type="button"
                  onClick={handleShareHtml}
                  className="py-3 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-black font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" />
                  <span>공유(.html)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>html (다운)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-black font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>인쇄 (A4 횡)</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 no-print">
                <button
                  type="button"
                  onClick={() => setPage('approval_line')}
                  className="py-3 rounded-xl bg-sky-200 hover:bg-sky-300 text-[#0A3244] font-extrabold text-sm"
                >
                  ← 결재선 지정
                </button>
                <button
                  type="button"
                  onClick={() => setPage('menu')}
                  className="py-3 rounded-xl bg-[#253BFF] hover:bg-[#1a2ee0] text-white font-extrabold text-sm"
                >
                  홈화면 →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ====================================================================
       * 6. 모달 영역 (버전 히스토리, 사용자 추가/변경, 실시규정 등록, 결재하기, 서명패드, 앱공유, 설정, 확인)
       * ================================================================== */}

      {/* 버전업 히스토리 관리 모달 */}
      {showVersionModal && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-[#0A3244] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="text-base font-black">버전업 히스토리 관리</h3>
                  <p className="text-[11px] text-sky-200">
                    현재 최신 버전: <strong className="text-amber-300">{latestVersion.version}</strong> ({latestVersion.date})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowVersionModal(false);
                  setVersionFormOpen(false);
                }}
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">
                  총 {sortedVersions.length}개 버전 이력 (최신 버전이 로그인 화면에 자동 표시됩니다)
                </span>
                <button
                  type="button"
                  onClick={openAddVersionForm}
                  className="px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>새 버전 등록</span>
                </button>
              </div>

              {versionFormOpen && (
                <div className="p-3.5 rounded-2xl bg-sky-50 border-2 border-sky-300 space-y-2.5 text-xs">
                  <div className="font-extrabold text-[#0A3244]">
                    {editingVersionId ? '버전 이력 수정' : '신규 버전업 내역 등록'}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">버전명</label>
                      <input
                        type="text"
                        value={versionForm.version}
                        onChange={(e) => setVersionForm({ ...versionForm, version: e.target.value })}
                        placeholder="V1.5.0"
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-extrabold bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">적용일</label>
                      <input
                        type="date"
                        value={versionForm.date}
                        onChange={(e) => setVersionForm({ ...versionForm, date: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">등록자</label>
                      <input
                        type="text"
                        value={versionForm.author}
                        onChange={(e) => setVersionForm({ ...versionForm, author: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">업데이트 제목</label>
                    <input
                      type="text"
                      value={versionForm.title}
                      onChange={(e) => setVersionForm({ ...versionForm, title: e.target.value })}
                      placeholder="예: 위험성평가 엑셀 내보내기 및 알림 기능 추가"
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      상세 변경 내역 (줄바꿈으로 항목 구분)
                    </label>
                    <textarea
                      rows={4}
                      value={versionForm.notesText}
                      onChange={(e) => setVersionForm({ ...versionForm, notesText: e.target.value })}
                      placeholder={'변경 사항 1\n변경 사항 2'}
                      className="w-full border border-slate-300 rounded-lg p-2 bg-white leading-relaxed"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setVersionFormOpen(false)}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-200 font-bold text-slate-700"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveVersion}
                      className="px-4 py-1.5 rounded-lg bg-[#253BFF] text-white font-extrabold"
                    >
                      저장
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {sortedVersions.map((ver, idx) => (
                  <div
                    key={ver.id}
                    className={`rounded-2xl border-2 p-3.5 ${
                      idx === 0
                        ? 'border-amber-400 bg-amber-50/60'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                            idx === 0
                              ? 'bg-amber-500 text-white'
                              : 'bg-[#0A3244] text-white'
                          }`}
                        >
                          {ver.version}
                        </span>
                        {idx === 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                            LATEST
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-slate-500">
                          {ver.date} · {ver.author || '관리자'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditVersionForm(ver)}
                          className="p-1 rounded-lg hover:bg-slate-200 text-slate-600"
                          title="수정"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {sortedVersions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteVersion(ver)}
                            className="p-1 rounded-lg hover:bg-rose-100 text-rose-600"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="font-extrabold text-sm text-[#0A3244] mb-1.5">{ver.title}</div>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                      {(ver.notes || []).map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  setShowVersionModal(false);
                  setVersionFormOpen(false);
                }}
                className="w-full py-2.5 rounded-xl bg-[#0A3244] hover:bg-slate-800 text-white font-extrabold text-sm"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 사용자 추가/변경 모달 */}
      {editingUserModal && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-base font-black text-[#0A3244]">
              {editingUserModal.id ? '사용자 정보 변경' : '신규 사용자 추가'}
            </h3>
            <div>
              <label className="font-bold text-slate-700 block mb-1">지점코드 (자동 매칭)</label>
              <input
                type="text"
                value={editingUserModal.branchCode}
                onChange={(e) => {
                  const code = e.target.value.trim();
                  const found = BRANCHES.find((b) => b.code === code);
                  setEditingUserModal({
                    ...editingUserModal,
                    branchCode: code,
                    branchName: found ? found.name : editingUserModal.branchName,
                  });
                }}
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">지점명</label>
              <select
                value={editingUserModal.branchCode}
                onChange={(e) => {
                  const found = BRANCHES.find((b) => b.code === e.target.value);
                  if (found) {
                    setEditingUserModal({
                      ...editingUserModal,
                      branchCode: found.code,
                      branchName: found.name,
                    });
                  }
                }}
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-bold bg-white"
              >
                {BRANCHES.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-slate-700 block mb-1">소속</label>
                <select
                  value={editingUserModal.dept}
                  onChange={(e) => setEditingUserModal({ ...editingUserModal, dept: e.target.value })}
                  className="w-full border-2 border-slate-300 rounded-xl px-2 py-2 bg-white"
                >
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">직책</label>
                <select
                  value={editingUserModal.position}
                  onChange={(e) =>
                    setEditingUserModal({ ...editingUserModal, position: e.target.value })
                  }
                  className="w-full border-2 border-slate-300 rounded-xl px-2 py-2 bg-white"
                >
                  {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">성명</label>
              <input
                type="text"
                value={editingUserModal.name}
                onChange={(e) => setEditingUserModal({ ...editingUserModal, name: e.target.value })}
                placeholder="성명 입력"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUserModal(null)}
                className="py-2.5 rounded-xl bg-slate-200 font-bold"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveBranchUser}
                className="py-2.5 rounded-xl bg-[#2563EB] text-white font-extrabold"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 실시규정 신규 등록 모달 */}
      {showAddRegModal && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-base font-black text-[#0A3244]">실시규정 등록 ({regYear}년)</h3>
            <div>
              <label className="font-bold text-slate-700 block mb-1">작성일</label>
              <input
                type="date"
                value={newRegForm.date}
                onChange={(e) => setNewRegForm({ ...newRegForm, date: e.target.value })}
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">규정 제목</label>
              <input
                type="text"
                value={newRegForm.title}
                onChange={(e) => setNewRegForm({ ...newRegForm, title: e.target.value })}
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                첨부파일 (PPT, PPTX, PDF, JPG, PNG · 최대 15MB)
              </label>
              <input
                type="file"
                accept={REG_ACCEPT_ATTR}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const check = validateRegFile(f);
                  if (!check.ok) {
                    e.target.value = '';
                    showToast(check.message, 'error');
                    return;
                  }
                  const attached = await readAttachmentFile(f);
                  setNewRegForm((prev) => ({
                    ...prev,
                    fileName: attached.fileName,
                    fileData: attached.fileData,
                    fileType: attached.fileType,
                    fileSize: attached.fileSize,
                  }));
                }}
                className="w-full text-xs"
              />
              {newRegForm.fileName && (
                <div className="mt-2 p-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-black shrink-0 ${getFileBadgeStyle(
                        newRegForm.fileName
                      )}`}
                    >
                      {getFileExt(newRegForm.fileName).toUpperCase()}
                    </span>
                    <span className="truncate font-bold text-slate-800">{newRegForm.fileName}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {formatFileSize(newRegForm.fileSize)}
                  </span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={regFileBusyId === 'new'}
                onClick={() => setShowAddRegModal(false)}
                className="py-2.5 rounded-xl bg-slate-200 font-bold"
              >
                취소
              </button>
              <button
                type="button"
                disabled={regFileBusyId === 'new'}
                onClick={async () => {
                  if (!newRegForm.title.trim()) {
                    showToast('규정 제목을 입력해주세요.', 'error');
                    return;
                  }
                  setRegFileBusyId('new');
                  try {
                    const newReg = {
                      id: `reg-${Date.now()}`,
                      year: regYear,
                      date: newRegForm.date || formatToday(),
                      title: newRegForm.title.trim(),
                      author: profile.name,
                      fileName: newRegForm.fileName,
                      fileType: newRegForm.fileType || '',
                      fileSize: newRegForm.fileSize || 0,
                      isDeleted: false,
                    };
                    await saveRegulationRecordWithFile(newReg, newRegForm.fileData || '');
                    setShowAddRegModal(false);
                    showToast('실시규정 및 첨부파일이 저장되었습니다.', 'success');
                  } catch {
                    showToast('실시규정 저장 중 오류가 발생했습니다.', 'error');
                  } finally {
                    setRegFileBusyId('');
                  }
                }}
                className="py-2.5 rounded-xl bg-[#2563EB] text-white font-extrabold"
              >
                {regFileBusyId === 'new' ? '업로드 중...' : '등록 저장'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 전자결재 (결재하기) 모달 */}
      {showApprovalModal && activeAssessment && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-[#0A3244] flex items-center gap-1.5">
                <PenTool className="w-4 h-4 text-[#253BFF]" />
                <span>전자결재 (결재하기)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowApprovalModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 mb-4 text-xs space-y-1">
              <div className="font-extrabold text-sm text-[#0A3244]">{activeAssessment.title}</div>
              <div className="text-slate-600 flex items-center justify-between">
                <span>
                  지점: [{profile.branchCode}] {profile.branch}
                </span>
                <span>
                  건수 <strong className="text-blue-600">{activeAssessment.items.length}건</strong> · 조치율{' '}
                  <strong className="text-red-600">{calcActionRate(activeAssessment.items)}%</strong>
                </span>
              </div>
            </div>

            {(activeAssessment.approvers || []).length === 0 ? (
              <div className="p-5 text-center border-2 border-dashed rounded-xl text-xs text-slate-500 mb-4">
                지정된 결재선이 없습니다. 먼저 결재선을 지정해주세요.
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-[11px] font-bold text-slate-500 mb-2">
                  ※ 최초 1회 서명 등록 후에는 클릭만으로 등록된 서명이 자동 재사용됩니다.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(activeAssessment.approvers || []).slice(0, 3).map((ap, i) => {
                    const savedSig = ap.signatureImg || savedSignatures[getSignatureKey(ap)] || '';
                    return (
                      <div key={ap.id} className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => toggleApproverSignature(ap.id)}
                          className={`rounded-xl border-2 p-2 text-center transition flex flex-col items-center justify-between min-h-[124px] ${
                            ap.signed
                              ? 'border-emerald-500 bg-emerald-50/50'
                              : 'border-slate-300 bg-white hover:border-blue-500'
                          }`}
                        >
                          <span className="text-[10px] font-bold text-slate-500">
                            {i === 0 ? '1차 결재자' : i === 1 ? '2차 결재자' : '최종 결재자'}
                          </span>
                          <span className="text-xs font-extrabold text-[#0A3244]">{ap.position}</span>
                          <span className="text-[10px] font-semibold text-slate-600">{ap.name}</span>
                          {ap.signed ? (
                            savedSig ? (
                              <img
                                src={savedSig}
                                alt={`${ap.name} 전자서명`}
                                className="my-1 max-h-10 max-w-full object-contain bg-white rounded border border-emerald-200 px-1"
                              />
                            ) : (
                              <span className="my-1 px-2 py-0.5 rounded border-2 border-red-600 text-red-600 font-black text-xs">
                                {ap.name} (인)
                              </span>
                            )
                          ) : (
                            <span className="my-1 px-2 py-1 rounded bg-blue-100 text-blue-700 font-bold text-[11px]">
                              {savedSig ? '등록서명 날인' : '서명 등록'}
                            </span>
                          )}
                          <span className="text-[9px] text-slate-500">{ap.signedAt || '미결재'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignaturePadTarget({ approver: ap })}
                          className="py-1 px-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0A3244] font-bold text-[10px] border border-slate-300"
                        >
                          {savedSig ? '서명 변경' : '서명 등록'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowApprovalModal(false);
                  setPage('approval_line');
                }}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A3244] font-bold text-xs border border-slate-300"
              >
                결재선 지정
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowApprovalModal(false);
                  setPage('print_share');
                }}
                className="py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-black font-bold text-xs"
              >
                인쇄 미리보기
              </button>
              <button
                type="button"
                onClick={() => setShowApprovalModal(false)}
                className="py-2.5 rounded-xl bg-[#0A3244] hover:bg-slate-800 text-white font-bold text-xs"
              >
                완료 닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1회 서명 등록 패드 모달 */}
      {signaturePadTarget && (
        <SignaturePadModal
          target={signaturePadTarget.approver}
          existingSignature={
            savedSignatures[getSignatureKey(signaturePadTarget.approver)] ||
            signaturePadTarget.approver.signatureImg ||
            ''
          }
          onClose={() => setSignaturePadTarget(null)}
          onSave={(sigDataUrl) => {
            applyApproverSignature(signaturePadTarget.approver, sigDataUrl);
            setSignaturePadTarget(null);
            showToast(
              `${signaturePadTarget.approver.name}님 서명이 저장 및 날인되었습니다. 앞으로 자동 재사용됩니다.`,
              'success'
            );
          }}
        />
      )}

      {/* 앱공유 모달 */}
      {showShareModal && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-xs w-full p-5 text-center shadow-2xl">
            <h3 className="text-base font-black text-[#0A3244] mb-1">앱 공유 QR 코드</h3>
            <p className="text-[11px] font-bold text-slate-500 mb-2">{DEPLOYED_DOMAIN}</p>
            <img src={appShareQrUrl} alt="앱 공유 QR" className="w-40 h-40 mx-auto mb-3 border rounded-xl p-2" />
            <button
              type="button"
              onClick={() => copyText(DEPLOYED_DOMAIN, '앱 도메인 주소')}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs mb-2"
            >
              앱 도메인 URL 복사
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-200 font-bold text-xs"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {/* 설정 모달 (Firebase 정보 + 오프닝/아이콘 이미지 미리보기) */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/55 z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0A3244]">시스템 설정</h3>
              <button type="button" onClick={() => setShowSettingsModal(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div><strong>프로젝트 ID:</strong> {firebaseConfig.projectId}</div>
              <div><strong>동기화 상태:</strong> {cloudStatus === 'connected' ? '실시간 연결됨' : '오프라인/로컬'}</div>
              <div><strong>최근 동기화:</strong> {lastSyncedAt || '-'}</div>
              <div><strong>현재 버전:</strong> {latestVersion.version} ({latestVersion.date})</div>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">오프닝 이미지 직접 테스트 업로드</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setCustomOpeningImg(await compressImageFile(f));
                  setOpeningImgFailed(false);
                  showToast('오프닝 이미지가 적용되었습니다.', 'success');
                }}
                className="w-full text-xs"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">앱 아이콘 직접 테스트 업로드</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setCustomIconImg(await compressImageFile(f));
                  showToast('앱 아이콘이 적용되었습니다.', 'success');
                }}
                className="w-full text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowSettingsModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#0A3244] text-white font-extrabold"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {/* 확인 모달 (confirm() 대체) */}
      {confirmModal && (
        <div className="fixed inset-0 bg-black/55 z-[65] flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-xs w-full p-5 text-center shadow-2xl">
            <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-2" />
            <h3 className="text-base font-black text-slate-900 mb-1">{confirmModal.title}</h3>
            <p className="text-xs text-slate-600 mb-4">{confirmModal.message}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="py-2.5 rounded-xl bg-slate-200 font-bold text-xs"
              >
                취소
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className="py-2.5 rounded-xl bg-red-600 text-white font-extrabold text-xs"
              >
                삭제 확인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 사진 확대 모달 */}
      {zoomPhoto && (
        <div
          onClick={() => setZoomPhoto('')}
          className="fixed inset-0 bg-black/80 z-[70] flex items-center justify-center p-4 cursor-pointer no-print"
        >
          <img src={zoomPhoto} alt="확대 사진" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}
