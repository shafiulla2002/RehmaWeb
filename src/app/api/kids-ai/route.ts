import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

type AIMode = 'lesson' | 'quiz' | 'story' | 'verse_actions';

function extractJsonObject(raw: string): Record<string, unknown> {
  let clean = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const s = clean.indexOf('{');
  const e = clean.lastIndexOf('}');
  if (s >= 0 && e > s) clean = clean.slice(s, e + 1);
  return JSON.parse(clean);
}

function buildCuratedFallback(mode: AIMode, topic: string) {
  const cleanTopic = topic.trim() || 'David and Goliath';
  if (mode === 'quiz') {
    return {
      title: `${cleanTopic} Bible Quiz`,
      titleTelugu: `${cleanTopic} బైబిల్ క్విజ్`,
      scriptureRef: '1 Samuel 17',
      pointsReward: 50,
      badgeReward: 'Scripture Explorer',
      coverEmoji: '🏆',
      questions: [
        {
          id: 'q1',
          questionEnglish: `What main truth does the Bible teach us through ${cleanTopic}?`,
          questionTelugu: `${cleanTopic} ద్వారా బైబిల్ మనకు బోధించే ముఖ్య సత్యం ఏమిటి?`,
          options: [
            'Trust God with courage and faith',
            'Rely only on human strength',
            'Give up when things are hard',
            'Forget to pray daily',
          ],
          optionsTelugu: [
            'ధైర్యం మరియు విశ్వాసంతో దేవుని నమ్మండి',
            'మానవ బలంపైనే ఆధారపడండి',
            'కష్టాలు వచ్చినప్పుడు వదిలేయండి',
            'ప్రతిరోజూ ప్రార్థించడం మర్చిపోండి',
          ],
          correctIndex: 0,
          explanation: 'God honors children who trust His Word with faithful courage.',
        },
        {
          id: 'q2',
          questionEnglish: 'How should we respond when we face fear or big challenges?',
          questionTelugu: 'భయం లేదా పెద్ద సవాళ్లు ఎదురైనప్పుడు మనం ఎలా స్పందించాలి?',
          options: [
            'Pray and remember God is with us',
            'Hide and refuse to listen',
            'Worry all day',
            'Blame our friends',
          ],
          optionsTelugu: [
            'ప్రార్థించి దేవుడు మనతో ఉన్నాడని గుర్తుంచుకోవాలి',
            'దాక్కుని వినడానికి నిరాకరించాలి',
            'రోజంతా చింతించాలి',
            'స్నేహితులను నిందించాలి',
          ],
          correctIndex: 0,
          explanation: 'Joshua 1:9 reminds us to be strong and courageous because God is with us.',
        },
        {
          id: 'q3',
          questionEnglish: 'Who gives wisdom and victory to believers?',
          questionTelugu: 'విశ్వాసులకు జ్ఞానం మరియు విజయం ఇచ్చేది ఎవరు?',
          options: [
            'The Lord Jesus Christ',
            'Chance and luck',
            'Only kings and soldiers',
            'Nobody',
          ],
          optionsTelugu: [
            'ప్రభువైన యేసుక్రీస్తు',
            'యాదృచ్ఛిక అదృష్టం',
            'రాజులు మరియు సైనికులు మాత్రమే',
            'ఎవరూ కాదు',
          ],
          correctIndex: 0,
          explanation: 'Victory belongs to the Lord when we walk in His truth.',
        },
      ],
    };
  }

  if (mode === 'story') {
    return {
      title: cleanTopic,
      titleTelugu: `${cleanTopic} (పిల్లల బైబిల్ కథ)`,
      scriptureRef: 'Holy Bible',
      theme: 'Faith & Courage',
      coverEmoji: '📖',
      readTime: '3 min read',
      summary: `An engaging Sunday School Bible story exploring ${cleanTopic} and how God strengthens faithful hearts.`,
      summaryTelugu: `${cleanTopic} గురించి మరియు దేవుడు విశ్వాసులను ఎలా బలపరుస్తాడో వివరించే పిల్లల బైబిల్ కథ.`,
      pages: [
        {
          pageNumber: 1,
          emoji: '🌅',
          headerEnglish: 'A Faithful Beginning',
          headerTelugu: 'విశ్వాసపు ప్రారంభం',
          textEnglish: `Every great work of God starts with a willing heart ready to listen to His voice. When facing ${cleanTopic}, faithfulness mattered most.`,
          textTelugu: `దేవుని గొప్ప కార్యములన్నీ ఆయన స్వరాన్ని వినడానికి సిద్ధమైన హృదయంతో ప్రారంభమవుతాయి.`,
        },
        {
          pageNumber: 2,
          emoji: '🛡️',
          headerEnglish: 'Trusting God in Action',
          headerTelugu: 'క్రియలో దేవుని నమ్మకం',
          textEnglish: `Instead of giving in to fear, God’s servant stepped forward in prayer, knowing the Lord watches over His children.`,
          textTelugu: `భయానికి లోనుకాకుండా, ప్రభువు తన పిల్లలను కాపాడుతాడని నమ్మి ప్రార్థనతో ముందుకు సాగారు.`,
        },
        {
          pageNumber: 3,
          emoji: '🎉',
          headerEnglish: 'Victory & Praise',
          headerTelugu: 'విజయము మరియు స్తుతి',
          textEnglish: `God brought a joyful victory so everyone could praise His name! We too can trust Jesus every day at home and school.`,
          textTelugu: `దేవుడు ఆనందకరమైన విజయాన్ని అనుగ్రహించాడు! మనం కూడా ప్రతిరోజూ యేసును నమ్మవచ్చు.`,
        },
      ],
      reflectionQuestions: [
        {
          questionEnglish: `What encouraged you most in ${cleanTopic}?`,
          questionTelugu: `${cleanTopic} కథలో మిమ్మల్ని ఎక్కువగా ప్రోత్సహించినది ఏమిటి?`,
        },
        {
          questionEnglish: 'How can we show faith and kindness this week?',
          questionTelugu: 'ఈ వారం మనం విశ్వాసం మరియు దయను ఎలా చూపగలము?',
        },
      ],
    };
  }

  if (mode === 'verse_actions') {
    return {
      handActions: [
        { word: 'Strong', gesture: 'Flex both arms like a superhero', gestureTelugu: 'రెండు చేతులు పైకెత్తి బలం చూపించండి' },
        { word: 'Courageous', gesture: 'Place right hand boldly over heart', gestureTelugu: 'కుడి చేతిని హృదయంపై ఉంచండి' },
        { word: 'Do Not Fear', gesture: 'Sweep hands outward with a smile', gestureTelugu: 'నవ్వుతూ చేతులను పక్కకు చాపండి' },
        { word: 'Lord With You', gesture: 'Point up to heaven then hug yourself', gestureTelugu: 'ఆకాశం వైపు చూపించి కౌగిలించుకోండి' },
      ],
      mnemonicRhyme: 'Hands up high, never fear — Jesus walks right beside us here!',
      mnemonicRhymeTelugu: 'భయపడకు నేస్తమా — యేసయ్య ఎప్పుడూ మన తోడున్నాడు సుమా!',
      familyTalkPrompt: `When did ${cleanTopic} remind our family to pray before feeling worried?`,
      familyTalkPromptTelugu: `భయం కలిగినప్పుడు ప్రార్థించాలని ${cleanTopic} మన కుటుంబానికి ఎలా గుర్తుచేసింది?`,
    };
  }

  return {
    title: cleanTopic,
    titleTelugu: `${cleanTopic} (ఆదివారపు పాఠం)`,
    scriptureRef: '1 Samuel 17:45 / Philippians 4:13',
    scriptureRefTelugu: '1 సమూయేలు 17:45 / ఫిలిప్పీయులకు 4:13',
    bigIdea: `With God on our side, children can face any challenge in ${cleanTopic} with faith and joy.`,
    bigIdeaTelugu: `దేవుడు మన పక్షాన ఉన్నప్పుడు, మనం విశ్వాసం మరియు ఆనందంతో ఏ సవాలునైనా ఎదుర్కొనగలము.`,
    memoryVerse: {
      reference: 'Philippians 4:13',
      referenceTelugu: 'ఫిలిప్పీయులకు 4:13',
      verseEnglish: 'I can do all things through Christ who strengthens me.',
      verseTelugu: 'నన్ను బలపరచువానియందే నేను సమస్తమును చేయగలను.',
    },
    teacherPrayer: {
      english: 'Heavenly Father, bless each child today with fearless faith and a love for Your Word. Amen.',
      telugu: 'పరలోకపు తండ్రీ, నేడు ప్రతి బిడ్డను ధైర్యమైన విశ్వాసముతోను నీ వాక్య ప్రేమతోను ఆశీర్వదించుము. ఆమేన్.',
    },
    suppliesNeeded: ['Bibles (English & Telugu)', 'Colored craft paper & markers', 'Memory verse cards', 'Stickers for star rewards'],
    schedule: [
      { timeMinutes: 5, segment: 'Welcome & Prayer', description: 'Greet children warmly and open with family prayer.' },
      { timeMinutes: 10, segment: 'Action Songs', description: 'Sing two joyful action worship songs together.' },
      { timeMinutes: 15, segment: 'Bible Story', description: `Tell the story of ${cleanTopic} with interactive questions.` },
      { timeMinutes: 10, segment: 'Craft & Activity', description: 'Hands-on craft reinforcing today’s memory verse.' },
      { timeMinutes: 5, segment: 'Memory Verse & Blessing', description: 'Recite bilingual memory verse and close in blessing.' },
    ],
  };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const mode = (body?.mode || 'lesson') as AIMode;
    const topic = String(body?.topic || 'David and Goliath').trim();

    const anthropicKey = (process.env.ANTHROPIC_API_KEY || '').trim();
    if (anthropicKey) {
      const promptMap: Record<AIMode, string> = {
        lesson: `Create a 45-minute bilingual English & Telugu Sunday School lesson JSON for topic "${topic}" matching schema {title,titleTelugu,scriptureRef,scriptureRefTelugu,bigIdea,bigIdeaTelugu,memoryVerse:{reference,referenceTelugu,verseEnglish,verseTelugu},teacherPrayer:{english,telugu},suppliesNeeded:[],schedule:[{timeMinutes,segment,description}]}. Return ONLY JSON.`,
        quiz: `Create a 4-question bilingual English & Telugu kids Bible quiz JSON for topic "${topic}" matching schema {title,titleTelugu,scriptureRef,pointsReward:50,badgeReward,coverEmoji:"🏆",questions:[{id,questionEnglish,questionTelugu,options:[4 items],optionsTelugu:[4 items],correctIndex:0,explanation}]}. Return ONLY JSON.`,
        story: `Create a 3-page bilingual English & Telugu kids Bible story JSON for topic "${topic}" matching schema {title,titleTelugu,scriptureRef,theme,coverEmoji:"📖",readTime:"3 min read",summary,summaryTelugu,pages:[{pageNumber,emoji,headerEnglish,headerTelugu,textEnglish,textTelugu}],reflectionQuestions:[{questionEnglish,questionTelugu}]}. Return ONLY JSON.`,
        verse_actions: `Create Sunday School memory verse hand actions JSON for "${topic}" matching schema {handActions:[{word,gesture,gestureTelugu}],mnemonicRhyme,mnemonicRhymeTelugu,familyTalkPrompt,familyTalkPromptTelugu}. Return ONLY JSON.`,
      };

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 1400,
          system: 'You are a bilingual Rhema Church Kids Ministry writer (English & Telugu). Output ONLY valid JSON.',
          messages: [{ role: 'user', content: promptMap[mode] }],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.content?.[0]?.text;
        if (text) {
          return NextResponse.json({ success: true, source: 'ai', data: extractJsonObject(text) });
        }
      }
    }

    return NextResponse.json({
      success: true,
      source: 'template',
      data: buildCuratedFallback(mode, topic),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Unable to generate content' },
      { status: 500 }
    );
  }
}
