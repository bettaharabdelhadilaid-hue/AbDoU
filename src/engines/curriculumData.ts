import { CurriculumLevelId, ExerciseConfig } from './exerciseGenerator';

export interface LessonExample {
  title: string;
  description: string;
  startValue: number;
  operations: Array<{ op: '+' | '-'; value: number }>;
}

export interface CurriculumLesson {
  id: string;
  title: string;
  objective: string;
  keyRule: string;
  examples: LessonExample[];
}

export interface CurriculumLevel {
  id: CurriculumLevelId;
  code: string;
  title: string;
  subtitle: string;
  summary: string;
  passingScore: number;
  lessons: CurriculumLesson[];
  practiceConfig: ExerciseConfig;
  assessmentConfig: ExerciseConfig;
}

export const CURRICULUM_LEVELS: CurriculumLevel[] = [
  {
    id: 0,
    code: 'المستوى 0',
    title: 'المقدمة وأساسيات السوروبان',
    subtitle: 'التعرف على المعداد، حركة الخرزات، تقنية الأصابع، وتمثيل الأعداد',
    summary:
      'يتكون المعداد الياباني من إطار خشبي، وعارضة حساب أفقية تفصل خرزة السماء (قيمتها 5) عن أربع خرزات للأرض (قيمة كل منها 1). القراءة تُحسب فقط للخرزات الملامسة للعارضة.',
    passingScore: 80,
    lessons: [
      {
        id: 'L0-1',
        title: 'أجزاء المعداد وتمثيل الأرقام 1 إلى 9',
        objective: 'فهم قيمة الخرزة العلوية (5) والخرزات السفلية (1) وتموضع الأصابع.',
        keyRule: 'نرفع الخرزات السفلية بالإبهام، وننزلها بالسبابة، ونحرّك الخرزة العلوية بالسبابة.',
        examples: [
          {
            title: 'تمثيل العدد 4 ثم إضافة 5',
            description: 'نرفع 4 خرزات سفلية بالإبهام، ثم ننزل خرزة السماء بالسبابة لنحصل على 9.',
            startValue: 0,
            operations: [
              { op: '+', value: 4 },
              { op: '+', value: 5 },
            ],
          },
          {
            title: 'تمثيل العدد 7',
            description: 'إنزال خرزة الـ 5 مع رفع خرزتين سفليتين نحو العارضة.',
            startValue: 0,
            operations: [{ op: '+', value: 7 }],
          },
        ],
      },
      {
        id: 'L0-2',
        title: 'تمثيل العشرات والمئات',
        objective: 'التمييز بين عمود الآحاد، العشرات، والمئات على المعداد.',
        keyRule: 'كل عمود نحو اليسار يضاعف القيمة المكانية بعشرة أضعاف (1، 10، 100، 1000).',
        examples: [
          {
            title: 'تمثيل العدد 35',
            description: '3 خرزات في عمود العشرات وخرزة علوية (5) في عمود الآحاد.',
            startValue: 0,
            operations: [{ op: '+', value: 35 }],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 0,
      operation: 'add',
      count: 6,
      termsCount: 2,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
      difficulty: 'beginner',
    },
    assessmentConfig: {
      level: 0,
      operation: 'add',
      count: 8,
      termsCount: 2,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
      difficulty: 'beginner',
      timeLimitSeconds: 180,
    },
  },
  {
    id: 1,
    code: 'المستوى 1',
    title: 'الجمع والطرح البسيط المباشر',
    subtitle: 'عمليات مباشرة من 1 إلى 9 دون حمل أو استلاف أو مكملات',
    summary:
      'في هذا المستوى تُحرّك الخرزات مباشرةً نحو العارضة أو بعيداً عنها، مع التحقق الصارم من عدم وجود نتائج سالبة أو أي مكمل للخمسة أو العشرة في جميع الخطوات.',
    passingScore: 85,
    lessons: [
      {
        id: 'L1-1',
        title: 'الجمع المباشر دون مكملات',
        objective: 'إضافة أرقام عندما تتوفر خرزات متاحة في نفس العمود.',
        keyRule: 'مثال: 2 + 2 = 4 و 1 + 5 = 6، كل الخرزات المطلوبة متاحة للتحريك المباشر.',
        examples: [
          {
            title: 'مثال: 1 + 2 + 5',
            description: 'نرفع خرزة 1، ثم خرزتين، ثم ننزل خرزة الـ 5 لنصل إلى 8.',
            startValue: 1,
            operations: [
              { op: '+', value: 2 },
              { op: '+', value: 5 },
            ],
          },
        ],
      },
      {
        id: 'L1-2',
        title: 'الطرح المباشر دون استلاف',
        objective: 'طرح أرقام مفعّلة فعلياً على العارضة (مثل 7 - 2 و 9 - 5).',
        keyRule: 'نبعد الخرزات المطلوبة فقط عن العارضة دون المساس ببقية الأعمدة.',
        examples: [
          {
            title: 'مثال: 9 - 5 - 2',
            description: 'نبدأ بالعدد 9، نرفع خرزة الـ 5 (يبقى 4)، ثم نبعد خرزتين لنحصل على 2.',
            startValue: 9,
            operations: [
              { op: '-', value: 5 },
              { op: '-', value: 2 },
            ],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 1,
      operation: 'mixed',
      count: 10,
      termsCount: 3,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
      difficulty: 'beginner',
    },
    assessmentConfig: {
      level: 1,
      operation: 'mixed',
      count: 12,
      termsCount: 3,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: false,
      difficulty: 'beginner',
      timeLimitSeconds: 240,
    },
  },
  {
    id: 2,
    code: 'المستوى 2',
    title: 'أصدقاء الخمسة (مكملات 5)',
    subtitle: 'استخدام الخرزة العلوية لتجاوز نقص الخرزات السفلية',
    summary:
      'عندما لا تكفي الخرزات السفلية لإضافة أو طرح الأعداد 1، 2، 3، 4، نستخدم قاعدة أصدقاء الخمسة: +4 = +5 - 1، +3 = +5 - 2، +2 = +5 - 3، +1 = +5 - 4، والعكس في الطرح.',
    passingScore: 80,
    lessons: [
      {
        id: 'L2-1',
        title: 'جمع أصدقاء الخمسة (+1 إلى +4)',
        objective: 'إتقان إنزال خرزة الخمسة وإبعاد المكمل من الخرزات السفلية.',
        keyRule: 'كل رقمين مجموعهما 5 هما صديقان: (1 و 4)، (2 و 3).',
        examples: [
          {
            title: 'مثال: 2 + 3 = 5',
            description: 'لإضافة 3 إلى 2، ننزل خرزة الـ 5 ونبعد خرزتين سفليتين (+5 - 2).',
            startValue: 2,
            operations: [{ op: '+', value: 3 }],
          },
          {
            title: 'مثال: 4 + 1 = 5',
            description: 'لإضافة 1 إلى 4، ننزل خرزة الـ 5 ونبعد 4 خرزات سفلية (+5 - 4).',
            startValue: 4,
            operations: [{ op: '+', value: 1 }],
          },
        ],
      },
      {
        id: 'L2-2',
        title: 'طرح أصدقاء الخمسة (-1 إلى -4)',
        objective: 'رفع خرزة الخمسة وتقريب المكمل عند الطرح.',
        keyRule: 'لطرح 3 من 5: نرفع خرزة الـ 5 ونضيف 2 (-3 = -5 + 2).',
        examples: [
          {
            title: 'مثال: 6 - 3 = 3',
            description: 'نرفع خرزة الـ 5 ونقرب خرزتين سفليتين لنحصل على 3.',
            startValue: 6,
            operations: [{ op: '-', value: 3 }],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 2,
      operation: 'mixed',
      count: 10,
      termsCount: 3,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: true,
      difficulty: 'intermediate',
    },
    assessmentConfig: {
      level: 2,
      operation: 'mixed',
      count: 12,
      termsCount: 4,
      minValue: 1,
      maxValue: 9,
      allowCarry: false,
      allowBorrow: false,
      allowFiveComplement: true,
      difficulty: 'intermediate',
      timeLimitSeconds: 240,
    },
  },
  {
    id: 3,
    code: 'المستوى 3',
    title: 'أصدقاء العشرة (الحمل والاستلاف)',
    subtitle: 'مكملات العشرة والانتقال بين الأعمدة والمكملات المركبة',
    summary:
      'يتعلم المتدرب قواعد الحمل (+10 - المكمل) وقواعد الاستلاف (-10 + المكمل) إضافة إلى المكملات المركبة للأعداد 6، 7، 8، 9.',
    passingScore: 80,
    lessons: [
      {
        id: 'L3-1',
        title: 'الجمع بالحمل (أصدقاء العشرة)',
        objective: 'إضافة 1 لعمود العشرات وطرح المكمل إلى 10 من الآحاد.',
        keyRule: 'لإضافة 8 مثلاً: نطرح 2 من الآحاد ونضيف 1 في العشرات (+10 - 2).',
        examples: [
          {
            title: 'مثال: 4 + 8 = 12',
            description: 'نبعد خرزتين من الآحاد (-2) ونرفع خرزة واحدة في العشرات (+10).',
            startValue: 4,
            operations: [{ op: '+', value: 8 }],
          },
          {
            title: 'مكمل مركب: 6 + 7 = 13',
            description: 'بما أن طرح 3 غير مباشر، نرفع 5 ونضيف 2 ثم نضيف 10.',
            startValue: 6,
            operations: [{ op: '+', value: 7 }],
          },
        ],
      },
      {
        id: 'L3-2',
        title: 'الطرح بالاستلاف',
        objective: 'استلاف 10 من العمود المجاور وإضافة المكمل في العمود الحالي.',
        keyRule: 'لطرح 7 مثلاً: نستلف 10 ونضيف 3 (-10 + 3).',
        examples: [
          {
            title: 'مثال: 12 - 8 = 4',
            description: 'ننقص 1 من العشرات (-10) ونضيف 2 في الآحاد (+2).',
            startValue: 12,
            operations: [{ op: '-', value: 8 }],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 3,
      operation: 'mixed',
      count: 10,
      termsCount: 4,
      minValue: 1,
      maxValue: 9,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'intermediate',
    },
    assessmentConfig: {
      level: 3,
      operation: 'mixed',
      count: 12,
      termsCount: 4,
      minValue: 1,
      maxValue: 19,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'intermediate',
      timeLimitSeconds: 300,
    },
  },
  {
    id: 4,
    code: 'المستوى 4',
    title: 'العمليات متعددة الحدود',
    subtitle: 'حساب سلاسل طويلة من 4 إلى 8 حدود متتالية بدقة وسرعة',
    summary:
      'الجمع المتسلسل والطرح المتداخل عبر سلاسل من 4، 5، 6 أو أكثر من الحدود مع أعداد من خانتين وثلاث خانات.',
    passingScore: 80,
    lessons: [
      {
        id: 'L4-1',
        title: 'إيقاع الحساب المتسلسل (4 إلى 6 حدود)',
        objective: 'تنفيذ عمليات متعاقبة من اليسار إلى اليمين دون توقف.',
        keyRule: 'ابدأ دائماً من الخانة الأكبر (المئات ثم العشرات ثم الآحاد) عند معالجة الأعداد متعددة الخانات.',
        examples: [
          {
            title: 'سلسلة من 4 حدود: 25 + 18 - 14 + 36',
            description: 'تطبيق الحمل والاستلاف المتتابع بسلاسة.',
            startValue: 25,
            operations: [
              { op: '+', value: 18 },
              { op: '-', value: 14 },
              { op: '+', value: 36 },
            ],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 4,
      operation: 'mixed',
      count: 10,
      termsCount: 6,
      minValue: 10,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
    },
    assessmentConfig: {
      level: 4,
      operation: 'mixed',
      count: 12,
      termsCount: 6,
      minValue: 10,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
      timeLimitSeconds: 360,
    },
  },
  {
    id: 5,
    code: 'المستوى 5',
    title: 'السوروبان الذهني (أنزان)',
    subtitle: 'الانتقال التدريجي من المعداد الملموس إلى التخيل الذهني',
    summary:
      'تكوين صورة ذهنية واضحة لخرزات السوروبان وإجراء العمليات دون لمس المعداد الفعلي، مع إمكانية إخفاء الخرزات تدريجياً.',
    passingScore: 80,
    lessons: [
      {
        id: 'L5-1',
        title: 'تخيل المعداد الذهني (Mental Visualization)',
        objective: 'تثبيت موضع العارضة والخرزات ذهنياً وإجراء 3 إلى 5 عمليات.',
        keyRule: 'أغمض عينيك أو حرّك أصابعك في الهواء لتثبيت الصورة البصرية للخرزات.',
        examples: [
          {
            title: 'تدريب ذهني: 14 + 25 - 12 + 8',
            description: 'تخيّل عمودي العشرات والآحاد وتحديثهما مع كل حد.',
            startValue: 14,
            operations: [
              { op: '+', value: 25 },
              { op: '-', value: 12 },
              { op: '+', value: 8 },
            ],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 5,
      operation: 'mixed',
      count: 10,
      termsCount: 5,
      minValue: 5,
      maxValue: 49,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'intermediate',
    },
    assessmentConfig: {
      level: 5,
      operation: 'mixed',
      count: 12,
      termsCount: 5,
      minValue: 10,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
      timeLimitSeconds: 240,
    },
  },
  {
    id: 6,
    code: 'المستوى 6',
    title: 'الفلاش أنزان الاحترافي',
    subtitle: 'قراءة الأعداد المتتابعة زمنياً بدقة عالية وبسرعات متدرجة',
    summary:
      'تدريب الذاكرة البصرية وسرعة المعالجة الذهنية عبر عرض أرقام متتابعة لفواصل زمنية محددة ثم استخراج الناتج النهائي.',
    passingScore: 80,
    lessons: [
      {
        id: 'L6-1',
        title: 'أساسيات التركيز البصري في الفلاش أنزان',
        objective: 'التقاط العدد لحظياً وتحديث الصورة الذهنية للمعداد قبل ظهور العدد التالي.',
        keyRule: 'لا تقرأ الأرقام بصوت داخلي طويل؛ حوّل الرقم فوراً إلى حركة خرزات ذهنية.',
        examples: [
          {
            title: 'تسلسل سريع من 4 أرقام',
            description: 'مثال: 7 ثم +6 ثم -3 ثم +9 = 19.',
            startValue: 7,
            operations: [
              { op: '+', value: 6 },
              { op: '-', value: 3 },
              { op: '+', value: 9 },
            ],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 6,
      operation: 'mixed',
      count: 8,
      termsCount: 5,
      minValue: 1,
      maxValue: 29,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
    },
    assessmentConfig: {
      level: 6,
      operation: 'mixed',
      count: 10,
      termsCount: 6,
      minValue: 5,
      maxValue: 49,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
      timeLimitSeconds: 240,
    },
  },
  {
    id: 7,
    code: 'المستوى 7',
    title: 'الحساب المتقدم (الضرب والقسمة)',
    subtitle: 'خوارزميات الضرب والقسمة المعتمدة على السوروبان الياباني',
    summary:
      'تطبيق قواعد وضع الناتج على المعداد لضرب الأعداد متعددة الخانات والقسمة المطولة بدقة منهجية.',
    passingScore: 80,
    lessons: [
      {
        id: 'L7-1',
        title: 'الضرب على السوروبان (عدد × رقم واحد أو رقمين)',
        objective: 'تحديد عمود البداية (مجموع عدد خانات المضروب والمضروب فيه) وإضافة الجداءات الجزئية.',
        keyRule: 'لضرب 24 × 3: نضرب 2 × 3 = 06 في خانة المئات والعشرات، ثم 4 × 3 = 12 في العشرات والآحاد = 72.',
        examples: [
          {
            title: 'تطبيق نواتج 24 × 3 على المعداد',
            description: 'إضافة 60 أولاً ثم إضافة 12 للحصول على 72.',
            startValue: 0,
            operations: [
              { op: '+', value: 60 },
              { op: '+', value: 12 },
            ],
          },
        ],
      },
      {
        id: 'L7-2',
        title: 'القسمة على السوروبان',
        objective: 'تقدير خارج القسمة وطرح الجداء الجزئي تدريجياً من المقسوم.',
        keyRule: 'في كل خطوة نضع رقم خارج القسمة يسار المقسوم ونطرح ناتج ضربه في المقسوم عليه.',
        examples: [
          {
            title: 'مثال: 96 ÷ 4 = 24',
            description: 'نضع 96، نقسم 9÷4=2 (نطرح 80 يبقى 16)، ثم 16÷4=4 (نطرح 16 يبقى 0).',
            startValue: 96,
            operations: [
              { op: '-', value: 80 },
              { op: '-', value: 16 },
            ],
          },
        ],
      },
    ],
    practiceConfig: {
      level: 7,
      operation: 'mul',
      count: 10,
      termsCount: 2,
      minValue: 12,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
    },
    assessmentConfig: {
      level: 7,
      operation: 'mul',
      count: 10,
      termsCount: 2,
      minValue: 12,
      maxValue: 99,
      allowCarry: true,
      allowBorrow: true,
      allowFiveComplement: true,
      difficulty: 'advanced',
      timeLimitSeconds: 360,
    },
  },
];
