/* uni-search.js: the smart search on this site's directory page, built on the Singapore directory's search
   (sg-institutions.js). The file is identical on the five sites that use it (Ireland, Finland, UK, Poland and New
   Zealand) except the SITE block below, which says how this site's data is laid out and which of its subject words each
   course group stands for.

   It understands an institution's name, its short name (initials like "UCD", or the alternative names in the data),
   any course a visitor might type (about 1,500 course names, degree abbreviations like B.Tech, MBA or LLB, and branch
   codes like CSE, ECE or AIML), and the town, city or region. Phrases of up to five words are matched whole, plurals and
   partial words are understood, a typo of a letter or two is forgiven, accents don't matter ("Lodz" finds Łódź), and
   when no institution matches every word, the ones matching the most words are shown instead of nothing.
   Everything runs on the page: nothing typed here is stored or sent anywhere.

   Used by the directory script through window.TC_uniSearch: find(rows, query), mark(name, result), status(...),
   wire({...}). Without this file, the directory falls back to its plain text search. */
(function () {
  'use strict';
  var SITE = {
    stop: 'ireland|eire',
    hint: 'Try a name like Trinity, a course like Nursing, or a place like Galway.',
    name: function (u) { return u.name; },
    alias: function (u) { return u.alt || ''; },
    fields: function (u) { return String(u.programs || '').split(','); },
    area: function (u) { return u.location; },
    type: function (u) { return u.type; },
    /* course group -> the subject words this directory lists ("=" a whole listed subject only) */
    groups: {
      it: ['computing', 'computer science', 'software', 'cyber security', 'data analytics'],
      data: ['data analytics', 'computing', 'computer science'],
      eng: ['engineering', 'robotics'],
      bus: ['business', 'management', 'marketing'],
      acc: ['accounting', 'finance', 'fintech'],
      health: ['medicine', 'nursing', 'pharmacy', 'pharmaceutical', 'physiotherapy', 'health'],
      design: ['design', 'architecture', 'animation', 'visual culture'],
      media: ['media', 'film', 'journalism', 'communications', 'animation'],
      arts: ['arts', 'fine art', '=art', 'music', 'composition', 'visual culture'],
      hosp: ['hospitality', 'hotel'],
      edu: ['education', 'teaching', 'home economics'],
      lang: ['english language'],
      prep: ['foundation year', 'pathway'],
      psy: ['psychology', 'counselling', 'psychotherapy', 'social care'],
      soc: ['social science', 'humanities', 'philosophy', 'criminology', 'development studies', 'liberal arts', 'theology'],
      log: [],
      sport: ['sport', 'leisure'],
      beauty: [],
      law: ['law', 'legal', 'barrister', 'criminology'],
      avi: [],
      retail: [],
      arch: ['architecture'],
      sci: ['=science', 'applied science', 'food science', 'marine science', 'pharmaceutical science', 'agriculture'],
      game: ['game design', 'animation'],
      tcm: [],
      agri: ['agriculture', 'food science'],
      trades: [],
      theo: ['theology']
    }
  };

  /* ======================= the engine (identical on all five sites) ======================= */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* lower case without accents: "Łódź" -> "lodz", "Wānanga" -> "wananga", "Jyväskylä" -> "jyvaskyla" ("ł" has no
     accent to strip under NFD, so it is mapped by hand) */
  function fold(s) { return String(s == null ? '' : s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  /* course search: any course name a visitor might type is mapped to subject groups, and each group to the subject
     words this site's data uses (SITE.groups). A course can sit in several groups. */
  var G = SITE.groups;
  var COURSE = {}, AREAS = {
    it: 'computing|computer|computers|computer science|cs|software|software engineering|software development|programming|coding|it|information technology|infocomm|ict|cybersecurity|cyber security|cyber|information security|network security|ethical hacking|digital forensics|networking|network engineering|network|cloud|cloud computing|devops|web development|web design|front end|frontend|back end|backend|full stack|fullstack|app development|mobile app development|mobile development|information systems|management information systems|mis|computer engineering|computer networks|database|databases|systems administration|it support|blockchain|internet of things|iot|embedded systems|game programming|human computer interaction|hci|quantum computing|distributed systems|computational science|informatics|digital technology|digital transformation|e-business|it management|business information systems|java|python|artificial intelligence|ai|machine learning|robotics|cloud engineering|computer systems',
    data: 'data|data science|data analytics|data analysis|data engineering|analytics|business analytics|business intelligence|ai|artificial intelligence|machine learning|ml|deep learning|neural networks|computer vision|natural language processing|nlp|generative ai|gen ai|big data|statistics|applied statistics|operations research|quantitative finance|data management|ai engineering|intelligent systems|robotics and ai|ai and robotics|applied ai|ai and data science|data and ai|prompt engineering|llm|large language models',
    eng: 'engineering|engineer|mechanical|mechanical engineering|electrical|electrical engineering|electronics|electronic|electronic engineering|electrical and electronic engineering|civil|civil engineering|structural engineering|chemical|chemical engineering|process engineering|biomedical|biomedical engineering|bioengineering|aerospace|aerospace engineering|aeronautical|aeronautical engineering|aircraft maintenance|marine|marine engineering|naval architecture|maritime|offshore engineering|industrial|industrial engineering|manufacturing|manufacturing engineering|production engineering|automotive|automotive engineering|environmental engineering|materials|materials science|materials engineering|robotics|mechatronics|automation|control engineering|instrumentation|energy|energy engineering|renewable energy|sustainable energy|power engineering|sustainability|computer engineering|systems engineering|engineering product development|construction|building services|telecommunications|telecommunication|communications engineering|semiconductor|semiconductors|microelectronics|nanotechnology|petroleum|petroleum engineering|mining|geotechnical|transportation engineering|nuclear|optical engineering|engineering management|precision engineering|electrical power|clean energy|green building|ai engineering|robotics engineering|software engineering',
    bus: 'business|business studies|business management|management|management studies|business administration|administration|mba|executive mba|emba|bba|commerce|bcom|entrepreneurship|innovation|international business|global business|project management|strategy|strategic management|economics|economic|business economics|marketing|digital marketing|advertising|branding|brand management|public relations|sales|human resources|human resource|human resource management|hr|hrm|retail|retail management|e-commerce|ecommerce|logistics|supply chain|operations|operations management|finance|accounting|accountancy|banking|fintech|hospitality management|event management|sports management|healthcare management|health services management|leadership|organisational behaviour|organizational behavior|consulting|management consulting|business analytics|business intelligence|family business|small business|real estate management|luxury management|luxury brand management|fashion management|arts management|aviation management|maritime management|shipping management|tourism management|public administration|management accounting|corporate governance|risk management|quality management|change management|innovation management|technology management|information management|office management|secretarial|business law|commercial law|international trade|trade|import export|procurement|purchasing|customer service|sales management|digital business|business communication|startup|startups|product management',
    acc: 'accounting|accountancy|accountant|acca|cpa|cima|chartered accountancy|finance|financial|financial management|financial planning|financial analysis|banking|banking and finance|investment|investment banking|wealth management|asset management|fund management|fintech|financial technology|actuarial|actuarial science|insurance|risk management|audit|auditing|tax|taxation|economics|financial engineering|quantitative finance|cfa|corporate finance|islamic finance|private banking|treasury|forensic accounting|management accounting|bookkeeping',
    health: 'health|healthcare|health care|health sciences|health science|allied health|public health|global health|medicine|medical|mbbs|md|doctor|surgery|nursing|nurse|registered nurse|enrolled nurse|midwifery|dentistry|dental|dental hygiene|oral health|pharmacy|pharmaceutical|pharmaceutical science|pharmacology|physiotherapy|physical therapy|occupational therapy|speech therapy|speech and language therapy|radiography|radiology|diagnostic radiography|radiation therapy|nutrition|dietetics|food and nutrition|optometry|biomedical science|biomedical|medical laboratory|medical technology|clinical|clinical research|mental health|health management|healthcare management|healthcare administration|health informatics|epidemiology|paramedic|emergency medicine|anatomy|physiology|podiatry|audiology|gerontology|elderly care|aged care|caregiving|care giving|community health|health promotion|sports medicine|rehabilitation|respiratory therapy|prosthetics|orthotics|medical sonography|sonography|ultrasound|nuclear medicine|pathology|psychiatry|neuroscience|immunology|microbiology|genetics|chinese medicine|traditional chinese medicine|tcm|acupuncture',
    design: 'design|graphic design|graphic|graphics|interior design|interior|interior architecture|spatial design|fashion|fashion design|fashion merchandising|fashion marketing|textile|textiles|textile design|product design|industrial design|ux|ui|ux design|ui design|ux ui|ui ux|user experience|user interface|interaction design|visual communication|visual communication design|communication design|architecture|digital art|illustration|animation|motion graphics|multimedia|multimedia design|web design|jewellery design|jewelry design|furniture design|landscape architecture|landscape design|design thinking|service design|branding|packaging design|exhibition design|set design|typography|creative|creative industries|creative technology|visual arts|visual effects|art and design|design and media',
    media: 'media|media studies|mass communication|mass comm|communication|communications|communication studies|journalism|film|films|film studies|filmmaking|film making|film production|cinema|screenwriting|broadcasting|broadcast|television|tv|tv production|radio|photography|digital media|new media|social media|content creation|content creator|public relations|advertising|creative writing|writing|publishing|media production|video production|video editing|post production|editing|sound design|podcasting|corporate communication|strategic communication|media management|interactive media|influencer marketing|design and media',
    arts: 'art|arts|fine art|fine arts|studio art|art history|music|music production|music technology|audio|audio engineering|sound engineering|sound|dance|theatre|theater|drama|performing arts|acting|musical theatre|contemporary music|classical music|music performance|composition|songwriting|vocal|voice|singing|piano|guitar|art therapy|arts management|curating|painting|sculpture|ceramics|printmaking|creative arts|applied arts|art and design|digital art|illustration|crafts|music business',
    game: 'games|game|gaming|game design|game development|game art|game programming|esports|animation|3d animation|2d animation|3d|3d modelling|3d modeling|vfx|visual effects|character animation|concept art|digital arts and animation|interactive design|virtual reality|vr|augmented reality|ar|xr|immersive media|metaverse',
    hosp: 'hospitality|hospitality management|hotel|hotel management|hotel administration|tourism|tourism management|travel|travel and tourism|events|event management|events management|mice|food and beverage|f&b|restaurant management|culinary|culinary arts|cooking|cookery|chef|pastry|pastry and baking|baking|bakery|patisserie|food|food service|bartending|barista|wine|sommelier|front office|housekeeping|cruise|cabin crew|flight attendant|leisure|resort management|catering|gastronomy|food business|food management',
    edu: 'education|teaching|teacher|teacher training|early childhood|early childhood education|early childhood care|preschool|pre-school|childcare|child care|kindergarten|montessori|training|adult education|educational psychology|special education|special needs|tesol|tefl|celta|english language teaching|curriculum|instructional design|learning design|educational technology|edtech|education management|education leadership|primary education|secondary education',
    lang: 'english|english language|language|languages|ielts|toefl|pte|cambridge english|chinese|mandarin|japanese|korean|french|german|spanish|malay|tamil|arabic|hindi|italian|linguistics|translation|interpreting|english literature|literature|language studies|applied linguistics|esl|business english|academic english|tesol|tefl',
    prep: 'foundation|foundation year|foundation programme|foundation program|foundation course|o level|o levels|a level|a levels|gce|igcse|ib|international baccalaureate|pre-university|pre university|pre-u|preparatory|aeis|school preparation|secondary school|high school|bridging|pathway|university pathway|matriculation',
    psy: 'psychology|applied psychology|clinical psychology|counselling|counseling|counselling psychology|mental health|social work|behavioural science|behavioral science|cognitive science|organisational psychology|organizational psychology|forensic psychology|child psychology|developmental psychology|therapy|family therapy|life coaching|coaching psychology|human development|human services|art therapy|sports psychology',
    soc: 'social sciences|social science|sociology|political science|politics|government|international relations|international studies|global studies|public policy|public administration|history|philosophy|geography|humanities|liberal arts|anthropology|economics|social work|criminology|criminal justice|asian studies|cultural studies|gender studies|area studies|urban studies|development studies|demography|archaeology|ethics|peace studies|security studies|diplomacy|literature|english literature',
    log: 'logistics|logistics management|supply chain|supply chain management|shipping|shipping management|maritime|maritime studies|maritime business|port management|procurement|purchasing|operations|operations management|freight|transport|transportation|transport management|warehousing|inventory management|aviation logistics|air transport',
    sport: 'sport|sports|sports science|sport science|exercise science|exercise and sport science|kinesiology|fitness|personal training|personal trainer|coaching|sports coaching|sports management|physical education|pe|sports psychology|sports therapy|athletics|outdoor education|recreation|health and fitness|yoga|sports nutrition|golf|golf management|swimming|sports medicine',
    beauty: 'beauty|beauty therapy|cosmetology|cosmetic|cosmetics|wellness|spa|spa management|aesthetics|aesthetic|makeup|make-up|make up|hairdressing|hair|hair styling|barbering|nail|nail art|nails|skincare|skin care|massage|aromatherapy|image consulting',
    law: 'law|legal|legal studies|llb|llm|jd|juris doctor|paralegal|international law|business law|commercial law|corporate law|criminal law|intellectual property|legal practice|arbitration|mediation|compliance|legal executive|criminology',
    avi: 'aviation|aviation management|pilot|pilot training|flight|flight training|aircraft|aircraft maintenance|aircraft engineering|airline|airline management|aerospace|aerospace engineering|aeronautical|aeronautics|air traffic control|airport management|cabin crew|flight attendant|drone|drones|uav|aviation logistics|air transport',
    retail: 'retail|retail management|e-commerce|ecommerce|merchandising|visual merchandising|fashion merchandising|store management|consumer behaviour|consumer behavior',
    arch: 'architecture|architectural|built environment|real estate|property|property management|urban planning|town planning|urban design|quantity surveying|surveying|construction|construction management|building|building science|facilities management|facility management|landscape architecture|interior architecture|sustainable design|green building|estate management|real estate management',
    sci: 'science|sciences|applied science|applied sciences|natural sciences|biology|biological sciences|life sciences|life science|chemistry|applied chemistry|physics|applied physics|mathematics|maths|math|applied mathematics|statistics|biotechnology|biotech|biochemistry|molecular biology|microbiology|genetics|food science|food technology|food science and technology|environmental science|environmental studies|earth science|geology|marine science|marine biology|biomedical science|pharmacology|chemical science|agriculture|agricultural science|agritech|aquaculture|horticulture|forestry|zoology|botany|ecology|conservation|astronomy|astrophysics|neuroscience|forensic science|forensics|laboratory science|lab technology|materials science|nanotechnology|sustainability|climate science|climate change|oceanography|meteorology|quantum|quantum physics',
    tcm: 'chinese medicine|traditional chinese medicine|tcm|acupuncture|herbal medicine|chinese herbal medicine|complementary medicine',
    /* three groups the Singapore list does not need: farming and the land, the building and motor trades, and
       theology (common in the UK, Irish and New Zealand registers) */
    agri: 'agriculture|agricultural|agricultural science|agribusiness|agri business|agritech|farming|farm management|horticulture|forestry|viticulture|winemaking|wine making|oenology|enology|aquaculture|fisheries|animal science|animal care|animal husbandry|veterinary|veterinary science|veterinary nursing|equine|equine studies|equine science|dairy|food production|primary industries|rural|rural studies|land management|soil science|plant science|crop science|life sciences',
    trades: 'trades|trade|trade skills|apprenticeship|apprenticeships|carpentry|joinery|plumbing|gasfitting|plumbing and gasfitting|electrician|electrical trades|automotive|automotive technology|motor mechanic|mechanic|mechanics|welding|fabrication|bricklaying|painting and decorating|hvac|refrigeration|diesel|heavy vehicle|panel beating|construction trades|building trades|vocational',
    theo: 'theology|theological|ministry|biblical studies|bible|bible college|divinity|religious studies|religion|pastoral|pastoral care|missions|mission|christian|christian studies|church|islamic studies|jewish studies|seminary|chaplaincy'
  };
  function addCourse(word, groups) {
    var l = COURSE[word] || (COURSE[word] = []);
    groups.forEach(function (g) { (G[g] || []).forEach(function (x) { if (l.indexOf(x) < 0) l.push(x); }); });
  }
  for (var gk in AREAS) AREAS[gk].split('|').forEach(function (w) { addCourse(w, [gk]); });
  /* degree abbreviations (B.Tech, BE, BSE, BCA, PGDM ...) mean their subject. The general ones (BSc, BA, MSc, MA, PhD)
     say only the level, so they are left out of the search (STOP below). */
  var ABBR = { btech: 'eng it', mtech: 'eng it', be: 'eng', me: 'eng', beng: 'eng', meng: 'eng', bse: 'eng it', mse: 'eng it', bsce: 'eng', bsee: 'eng', bscs: 'it data', mscs: 'it data',
    bscit: 'it', bit: 'it', mit: 'it', bis: 'it', bcs: 'it', bca: 'it', mca: 'it', bsit: 'it', msit: 'it', mscit: 'it', msds: 'data it', bsds: 'data it', msai: 'data it', msba: 'data bus',
    bba: 'bus', mba: 'bus', emba: 'bus', pgdm: 'bus', pgdba: 'bus', pgp: 'bus', bbm: 'bus', bms: 'bus', bbs: 'bus', bcom: 'bus acc', mcom: 'bus acc', mim: 'bus', msm: 'bus', dba: 'bus', mfin: 'acc bus', macc: 'acc', bacc: 'acc', bfin: 'acc', mhrm: 'bus', mib: 'bus',
    bhm: 'hosp', bhmct: 'hosp', bhms: 'health', bhtm: 'hosp', bttm: 'hosp', bcatering: 'hosp',
    mbbs: 'health', bds: 'health', mds: 'health', bpharm: 'health sci', mpharm: 'health sci', pharmd: 'health', bpt: 'health sport', mpt: 'health', bot: 'health', bsn: 'health', bscn: 'health', msn: 'health', bmlt: 'health sci', bams: 'health', bums: 'health', bnys: 'health', mph: 'health', mha: 'health bus', bvsc: 'health sci agri', dvm: 'health sci agri',
    barch: 'arch design', march: 'arch design', bplan: 'arch', mplan: 'arch',
    bdes: 'design', mdes: 'design', bfa: 'arts design', mfa: 'arts design', bva: 'arts design', mva: 'arts design', bft: 'design retail', mft: 'design', bpa: 'arts', bmus: 'arts', mmus: 'arts',
    bjmc: 'media', mjmc: 'media', bmm: 'media', bmc: 'media', bjc: 'media', mmc: 'media',
    llb: 'law', llm: 'law', ballb: 'law', bballb: 'law', jd: 'law',
    bed: 'edu', med: 'edu', bped: 'edu sport', mped: 'sport edu', bele: 'edu',
    bsw: 'psy soc', msw: 'psy soc',
    bstat: 'data sci', mstat: 'data sci', bmath: 'sci',
    bscag: 'sci agri', bscagri: 'sci agri', bfsc: 'sci agri', bscnursing: 'health' };
  for (var ab in ABBR) addCourse(ab, ABBR[ab].split(' '));
  /* branch and programme codes as students write them (India, the UAE and elsewhere): engineering branches (CSE, ECE,
     EEE, AIML, AI&DS ...), school streams (PCM, PCB ...), professional qualifications (CA, CMA, CFA ...), and medical,
     law, design, hotel, media, teaching and diploma codes. Each line: the codes and names, and the groups they belong to. */
  var BRANCH = {
    'cse,cs,cs&e,cs&it,csit,cst,cse aiml,cse ai,cse ds,cs ai,csbs,csd,cse cyber security,cs cyber,cy,cyber security engineering,computer science and engineering,computer science engineering,computer science and business systems,computer science and design,computer science and technology,computer and communication engineering,cce,cme,mnc,mac,mathematics and computing,math and computing,information science,information science and engineering,ise,it engineering,iot engineering,ece iot': 'it data eng',
    'aiml,ai ml,ai&ml,aids,ai ds,ai&ds,dsai,ai and ds,ai and ml,ds,artificial intelligence and data science,artificial intelligence and machine learning,cse data science,data science engineering,ai and data science engineering': 'data it eng',
    'ece,ec,ecm,ecs,electronics and communication,electronics and communication engineering,electronic and communication engineering,entc,extc,etc engineering,ete,electronics and telecommunication,electronics and telecommunication engineering,el,elex,electronics engineering,vlsi,vlsi design,embedded,embedded systems': 'eng it',
    'eee,ee,eie,ei,ice,ic,electrical and electronics,electrical and electronics engineering,electrical and electronic engineering,electronics and instrumentation,electronics and instrumentation engineering,instrumentation and control,instrumentation and control engineering,instrumentation engineering,power systems,power electronics': 'eng',
    'mech,me,mae,mechanical and automation,automation and robotics,ra,rae,robo,mct,mtrx,mechatronics engineering,production engineering,production and industrial engineering,ipe,pie,ip,industrial and production engineering,thermal engineering,cad cam,cad,cam,manufacturing technology,tool engineering,tool and die': 'eng',
    'ce,civil,civ,civil and environmental engineering,environmental,env,ene,ees,structural,transportation,geoinformatics,remote sensing,gis,surveying engineering,water resources,hydraulics': 'eng arch',
    'che,chem,ch,chemical technology,petrochemical,petroleum,pe,petro,polymer,polymer engineering,plastics,plastics engineering,plastic technology,ceramic,ceramic engineering,ceramics technology,rubber technology,leather technology,paper technology,pulp and paper,printing technology,printing,oil and gas,refinery': 'eng sci',
    'bt,biotech,biotechnology engineering,bme,bio med,biomedical eng,bioinformatics,biomedical instrumentation,genetic engineering,biochemical engineering,food technology engineering,dairy technology,food engineering': 'eng sci health',
    'ae,aero,aeronautical,aerospace eng,aeronautics engineering,ame,aircraft maintenance engineering,avionics,auto,au,automobile,automobile engineering,automotive technology': 'eng avi',
    'mt,mme,metallurgy,metallurgical,metallurgical engineering,materials and metallurgical engineering,mining engineering,mining machinery,mineral engineering': 'eng sci',
    'tt,textile,textile engineering,textile technology,ft,fashion technology,apparel,apparel design,knitwear design,leather design,accessory design,nift': 'design eng retail',
    'ag,agri,agricultural engineering,agriculture engineering,agri eng,dairy,fisheries,bfsc,bsc ag,bscag,bsc agri,bscagri,horticulture science,food processing': 'sci eng agri',
    'marine engineering,marine eng,na,naval architecture and ocean engineering,ocean engineering,nautical science,nautical,dns,gme,merchant navy,ship building': 'eng log',
    'ep,engineering physics,engineering design,fire and safety,fire and safety engineering,safety engineering,fire engineering,industrial safety,hse,nuclear engineering,energy engineering,solar energy': 'eng',
    'pcm,mpc,mpcs,mscs,mstcs,science stream,maths stream': 'eng sci it',
    'pcb,bipc,zbc,cbz,bzc,biology stream,medical stream': 'health sci',
    'commerce,commerce stream,cec,mec,cma,icwa,cs executive,company secretary,company secretaryship,ca,ca foundation,ca inter,chartered accountant,cfa,frm,cpa,acca,cima,cia,cisa,enrolled agent': 'acc bus',
    'hec,humanities,humanities stream,arts stream,ba english,ba economics,ba psychology,ba history,ba political science,ba sociology,ba hons,ma english,ma economics': 'soc lang',
    'pgdbm,pgpm,pgdba,pgp,epgdm,epgp,mms,mfm,mhrm,mib,mmm,bba hons,bbm,bba ib,bba aviation,bba hospitality,bms,bba finance,bba marketing,bba hr,bba it': 'bus',
    'bmrit,bscmlt,bsc mlt,dmlt,mlt,boptom,optom,baslp,aslp,bot,mot,dpt,mpt,bpt,gnm,anm,bsc nursing,post basic nursing,pbbsc,bams,bhms,bums,bsms,bnys,pharmd,dpharm,d pharm,bpharma,mpharma,b pharma,dha,mha,mph,bvsc,bvsc ah,bds,mds,mbbs,md,ms surgery,neet': 'health',
    'ballb,bballb,bcomllb,bscllb,ba llb,bba llb,bcom llb,bsc llb,llb hons,llm,clat': 'law',
    'bdes,mdes,bfa,mfa,bva,mva,bft,mft,bid,interior designing,uid,nid,ui ux,uiux': 'design arts',
    'bhm,bhmct,bhtm,bttm,bsc hha,bscha,hha,dhm,hotel management and catering technology,hmct,catering technology,ihm': 'hosp',
    'bjmc,bajmc,bmm,bmc,bamc,mamc,mjmc,bscm,mass media,ba journalism,ba mass communication': 'media',
    'bed,med,bped,mped,deled,d el ed,ntt,ecce,ttc,b el ed,bele': 'edu',
    'bcs,bscs,mscs,mcs,mis,msit,mist,bict,bis,bsse,msse,bscit,mscit,bsc it,msc it,bsc cs,msc cs,bca hons,bca ai,bca data science,mca ai,adca,dca,pgdca,o level computer,ccc,ccna,ccnp,aws,azure,comptia': 'it',
    'bsc data science,msc data science,msc ai,msc analytics,ms data science,ms analytics,ms ai,msba,mban': 'data it',
    'dce,dme,deee,dece,dcse,diploma in engineering,diploma engineering,lateral entry': 'eng it',
    'bmus,mmus,bpa,mpa music,ba music,ba dance,ba theatre,bpa dance': 'arts',
    'bsw,msw,ba social work': 'psy soc',
    'bstat,mstat,bmath,bsc maths,bsc physics,bsc chemistry,bsc biology,bsc zoology,bsc botany,bsc microbiology,bsc biotechnology,bsc biochemistry,bsc forensic science,bsc environmental science,msc chemistry,msc physics,msc maths': 'sci',
    'cpl,ppl,atpl,commercial pilot,commercial pilot licence,commercial pilot license,ame course,dgca': 'avi eng' };
  for (var br in BRANCH) br.split(',').forEach(function (k) { addCourse(k, BRANCH[br].split(' ')); });
  var CKEYS = Object.keys(COURSE), CWORDS = CKEYS.filter(function (k) { return k.indexOf(' ') < 0; });
  /* words that say what level or kind of study, not what subject: left out of a course search ("bachelor of computer
     science" searches for computer science) unless they are all the visitor typed. SITE.stop adds the country's name. */
  var STOP = new RegExp('^(degree|degrees|bachelor|bachelors|bachelor\'s|master|masters|master\'s|diploma|diplomas|advanced|higher|graduate|postgraduate|undergraduate|course|courses|program|programme|programs|programmes|study|studies|studying|in|of|and|&|the|for|with|a|an|to|on|at|near|bsc|ba|msc|ma|ms|mres|pg|pgd|pgdip|postgrad|grad|executive|online|parttime|part-time|fulltime|full-time|year|years|mphil|phd|doctorate|certificate|cert|hons|honours|honors|specialist|specialisation|specialization|major|minor|i|want|looking|like|best|top|good|what|which|where|how|is|are|can|do|does|my|any|about|offer|offers|offering|teach|teaches|available|options|option|field|stream|subject|subjects|branch|university|universities|college|colleges|institute|institutes|institution|institutions|school|schools|uni|unis' + (SITE.stop ? '|' + SITE.stop : '') + ')$');
  /* split a query into terms: known course names of up to five words stay together, then level words are dropped */
  function terms(raw) {
    raw = raw.replace(/\./g, '').replace(/[\/,()+:;!?"“”]/g, ' ').replace(/\s-\s/g, ' ').replace(/(\b[a-z]{1,4})\s*&\s*([a-z]{1,4}\b)/g, function (m, a, b) { return COURSE[a + '&' + b] ? a + '&' + b : m; });
    var w0 = raw.split(/\s+/).filter(Boolean), w = [], out = [], i = 0;
    /* "b tech", "b-tech", "m.sc" (dots already gone): a split degree abbreviation is joined back up */
    for (var x = 0; x < w0.length; x++) {
      var c = w0[x];
      if (/^(b|m|d|pg|ba|bsc|msc|ma)$/.test(c) && x + 1 < w0.length && COURSE[c + w0[x + 1].replace(/-/g, '')]) { w.push(c + w0[x + 1].replace(/-/g, '')); x++; }
      else if (/[-&]/.test(c) && c.length > 1 && !COURSE[c]) {
        /* "cse-aiml", "ai&ds": the joined code if it is one, else its parts */
        var e = c.replace(/[-&]/g, '');
        if (COURSE[e]) w.push(e); else c.split(/[-&]+/).forEach(function (q) { if (q) w.push(q); });
      } else w.push(c);
    }
    while (i < w.length) {
      var hit = 0;
      for (var n = 5; n >= 2; n--) { if (i + n <= w.length && COURSE[w.slice(i, i + n).join(' ')]) { hit = n; break; } }
      if (hit) { out.push(w.slice(i, i + hit).join(' ')); i += hit; } else { if (!STOP.test(w[i])) out.push(w[i]); i++; }
    }
    if (!out.length) out = w.filter(function (x) { return x !== '&'; });
    return out;
  }
  /* how far apart two words are, in letters changed, added, removed or swapped with the next ("otgao" is one off
     "otago"); stops counting past 2 */
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    var pp = null, p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var c = [i], lo = i;
      for (j = 1; j <= b.length; j++) {
        var v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
        c[j] = v; if (v < lo) lo = v;
      }
      if (lo > 2) return 3;
      pp = p; p = c;
    }
    return p[b.length];
  }
  function typoLimit(t) { return t.length >= 8 ? 2 : 1; }
  var cMemo = {};
  function courseOf(t) {
    if (t in cMemo) return cMemo[t];
    var r = null, k, i;
    if (COURSE[t]) r = COURSE[t];
    if (!r) { var s1 = t.replace(/ies$/, 'y').replace(/([^s])s$/, '$1'); if (COURSE[s1]) r = COURSE[s1]; }
    /* the start of a course name ("busin", "psych") */
    if (!r && t.length >= 4) for (i = 0; i < CKEYS.length; i++) { if (CKEYS[i].indexOf(t) === 0) { r = COURSE[CKEYS[i]]; break; } }
    /* a word inside a longer course name ("intelligence", "learning", "chain") */
    if (!r && t.length >= 4) for (i = 0; i < CKEYS.length; i++) { k = CKEYS[i]; if (k.indexOf(' ') > 0 && (' ' + k).indexOf(' ' + t) > -1) { r = COURSE[k]; break; } }
    /* a typo: one letter off for short words, two for long ones */
    if (!r && t.length >= 5 && t.indexOf(' ') < 0) { var best = 9, lim = typoLimit(t); for (i = 0; i < CWORDS.length; i++) { var d = dist(t, CWORDS[i]); if (d <= lim && d < best) { best = d; r = COURSE[CWORDS[i]]; } } }
    return (cMemo[t] = r);
  }

  /* initials, as a short name: "University College Dublin" -> "UCD" */
  function initials(name) {
    var all = String(name || '').replace(/[()\-–,]/g, ' ').split(/\s+/).filter(function (w) { return w && w[0] !== w[0].toLowerCase() && !/^(Of|The|And|For|In|At)$/.test(w); })
      .map(function (w) { return w[0]; }).join('').toLowerCase();
    /* "London School of Economics and Political Science": "lse" and "lsep" both count */
    return [all.slice(0, 3), all.slice(0, 4)].filter(function (x, i, l) { return x.length > 1 && l.indexOf(x) === i; });
  }
  function words(s) { return s.split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; }); }
  /* each row's searchable text, made once (again when SITE.stamp changes, e.g. once Finland's course list has loaded) */
  function prep(u) {
    var st = SITE.stamp ? SITE.stamp() : 0;
    if (u.__us && u.__us.st === st) return u.__us;
    var name = fold(SITE.name(u)), alias = fold(SITE.alias ? SITE.alias(u) : ''), area = fold(SITE.area(u));
    var items = (SITE.fields(u) || []).map(function (x) { return fold(x).trim(); }).filter(Boolean);
    var sh = initials(SITE.name(u));
    var s = u.__us = { st: st, n: name, nw: words(name), al: alias, a: alias + ' ' + sh.join(' '), aw: words(alias), sh: sh,
      f: items.join(' | '), fi: '|' + items.join('|') + '|', l: area, lw: words(area), t: fold(SITE.type ? SITE.type(u) : ''),
      /* a small lift for ranked institutions, so among equally good matches the better known come first; never
         enough to put a related subject above the one the visitor typed */
      tier: SITE.tier ? SITE.tier(u) : (u.ranked && u.rank ? Math.max(2, 16 - u.rank) : 0) };
    return s;
  }
  /* what a term can mean: itself (unless it is a short course word like "it" or "ai", matched only through its
     subjects), then the subject words it stands for. A subject word marked "=" must be a whole listed subject; one
     marked "~" is a broad field ("Health & Welfare"), a weaker match. */
  function variants(t) {
    var c = courseOf(t), out = [];
    if (!c || t.length > 3) out.push({ v: t, lit: 1 });
    (c || []).forEach(function (x) { var k = x.charAt(0); out.push(k === '=' || k === '~' ? { v: x.slice(1), item: 1, broad: k === '~', lit: x.slice(1) === t } : { v: x, lit: x === t }); });
    return out;
  }
  function scoreTok(s, t) {
    var best = 0, vs = variants(t);
    /* an exact short name wins ("UCD"), unless the word is also a course and the short name was only made up from the
       initials ("IT" is a course, not Irish Times College) */
    if (s.sh.indexOf(t) > -1 && (!courseOf(t) || (' ' + s.al + ' ').indexOf(' ' + t + ' ') > -1)) best = 140;
    for (var i = 0; i < vs.length; i++) {
      var o = vs[i], v = o.v, sc = 0;
      if (o.item) { if (s.fi.indexOf('|' + v + '|') > -1) sc = o.lit ? 40 : o.broad ? 12 : 24; }
      else {
        /* the visitor's own word in the name counts most (a whole word more than a word's start: "oxford" puts the
           University of Oxford above Oxford Brookes); a related subject word in the name counts less than a subject
           the institution actually lists */
        if (o.lit && s.n.indexOf(v) === 0) sc = 110;
        else if (o.lit && s.nw.indexOf(v) > -1) sc = 106;
        else if (s.nw.some(function (w) { return w.indexOf(v) === 0; })) sc = o.lit ? 80 : 32;
        else if (s.n.indexOf(v) > -1) sc = o.lit ? 55 : 28;
        else if (s.a.indexOf(v) > -1) sc = o.lit ? 50 : 30;
        /* where the data lists broad fields only (SITE.broadFields), a related word is not matched against them */
        else if (s.f.indexOf(v) > -1 && (o.lit || !SITE.broadFields)) sc = o.lit ? 40 : 24;
        else if (s.l.indexOf(v) > -1) sc = 22;
        else if (s.t.indexOf(v) > -1) sc = 16;
      }
      if (sc > best) best = sc;
    }
    /* a misspelt name or place ("Galwey", "Krakov"): a letter off for short words, two for long ones */
    if (!best && t.length >= 5 && t.indexOf(' ') < 0 && !courseOf(t)) {
      /* a letter off scores more than two */
      var lim = typoLimit(t), off = function (ws) { var d = 3; ws.forEach(function (w) { var x = dist(t, w); if (x < d) d = x; }); return d <= lim ? d : 0; }, d;
      if ((d = off(s.nw))) best = d === 1 ? 30 : 20; else if ((d = off(s.aw))) best = d === 1 ? 26 : 16; else if ((d = off(s.lw))) best = d === 1 ? 18 : 12;
    }
    return best;
  }

  /* find(rows, query): the rows that match, best first. Institutions matching every word come first; when none match
     them all, the ones matching the most words are shown instead of nothing (partial: true).
     Returns { q, toks, list, partial, score(u) }; with an empty query, list is rows unchanged. */
  function find(rows, raw) {
    var q = String(raw == null ? '' : raw).trim(), toks = q ? terms(fold(q)) : [], scores = new Map();
    var res = { q: q, toks: toks, list: rows.slice(), partial: false, score: function (u) { return scores.has(u) ? scores.get(u) : -1; } };
    if (!toks.length) return res;
    var full = [], part = [];
    for (var i = 0; i < rows.length; i++) {
      var u = rows[i], s = prep(u), tot = 0, hits = 0;
      for (var j = 0; j < toks.length; j++) { var sc = scoreTok(s, toks[j]); if (sc) { hits++; tot += sc; } }
      if (hits === toks.length) full.push([tot + s.tier, u]); else if (hits) part.push([hits * 1000 + tot + s.tier, u]);
    }
    if (!full.length && part.length) { full = part; res.partial = true; }
    full.sort(function (a, b) { return b[0] - a[0] || SITE.name(a[1]).localeCompare(SITE.name(b[1])); });
    res.list = full.map(function (x) { scores.set(x[1], x[0]); return x[1]; });
    return res;
  }

  /* the name with the parts the visitor typed marked (<mark>), as escaped HTML */
  function mark(name, res) {
    name = String(name == null ? '' : name);
    var toks = res && res.toks ? res.toks : [];
    if (!toks.length) return esc(name);
    /* fold the name letter by letter, remembering where each folded letter came from */
    var f = '', at = [];
    for (var i = 0; i < name.length; i++) { var c = fold(name[i]); for (var k = 0; k < c.length; k++) { f += c[k]; at.push(i); } }
    var marks = [];
    toks.forEach(function (t) {
      if (t.length < 2) return;
      var p = f.indexOf(t);
      while (p > -1 && p > 0 && /[a-z0-9]/.test(f[p - 1])) p = f.indexOf(t, p + 1);   // the start of a word only
      if (p > -1) marks.push([at[p], at[p + t.length - 1] + 1]);
    });
    if (!marks.length) return esc(name);
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    marks.forEach(function (m) { if (m[0] < pos) return; out += esc(name.slice(pos, m[0])) + '<mark>' + esc(name.slice(m[0], m[1])) + '</mark>'; pos = m[1]; });
    return out + esc(name.slice(pos));
  }

  /* the line under the search box: examples before a search, then how many matched */
  function status(n, res, bestFirst) {
    if (!res || !res.toks.length) return SITE.hint;
    if (!n) return 'No institution matches \u201c' + res.q + '\u201d' + (SITE.noMatch || '. Try a course or a place instead.');
    var order = bestFirst ? ', best first' : '';
    if (res.partial) return 'No exact match for \u201c' + res.q + '\u201d. Showing the ' + (n === 1 ? 'closest one' : n + ' closest') + order + '.';
    return n + (n === 1 ? ' match' : ' matches') + order;
  }

  /* the extras around the search box: quick course chips fill the box and search, the "/" key jumps to the box, and a
     ?q= link opens with that search. opts: { input, chips (element), hint (element), run(q, from) } */
  function wire(o) {
    if (!o || !o.input) return;
    if (o.chips) o.chips.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-us-q]');
      if (!b) return;
      o.input.value = b.getAttribute('data-us-q');
      o.run(o.input.value, 'chip');
      try { o.input.focus({ preventScroll: true }); } catch (err) { /* old browser */ }
    });
    if (o.slash !== false) {
      o.input.setAttribute('aria-keyshortcuts', '/');
      window.addEventListener('keydown', function (e) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        var a = document.activeElement || {};
        if (a === o.input || /input|textarea|select/i.test(a.tagName || '') || a.isContentEditable) return;
        if (document.querySelector('dialog[open], [aria-modal="true"]:not([hidden]):not([aria-hidden="true"])')) return;
        e.preventDefault();
        o.input.focus({ preventScroll: true });
        o.input.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
    }
    if (o.deepLink !== false) {
      var q0 = '';
      try { q0 = (new URLSearchParams(location.search).get('q') || '').slice(0, 80); } catch (err) { /* old browser */ }
      if (q0 && !o.input.value) { o.input.value = q0; o.run(q0, 'link'); }
    }
  }

  window.TC_uniSearch = { find: find, mark: mark, status: status, wire: wire, fold: fold, terms: function (q) { return terms(fold(q)); }, hint: SITE.hint };
})();
