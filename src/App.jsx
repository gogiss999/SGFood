import React,{useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {motion,AnimatePresence} from 'framer-motion'
import {Activity,Apple,ArrowDown,ArrowUp,CalendarDays,ChartNoAxesCombined,Check,ChevronRight,Clock,CloudDownload, Droplets,House,Leaf,Plus, Pill, Settings,Utensils,Weight,X,Search, Moon,Sun,Download,Upload,Trash2} from 'lucide-react'
import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis,BarChart,Bar} from 'recharts'
import {initialState,targets} from './data'
import {weeklyMenus} from './menus'
import {readState,writeState,exportJSON,importJSON} from './db'

const tabs=[['home','Главная','Home',House],['food','Дневник','Diary',Utensils],['catalog','Каталог','Foods',Apple],['plan','План','Plan',CalendarDays],['stats','Статистика','Stats',ChartNoAxesCombined],['more','Ещё','More',Settings]]
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const weekDates=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return Array.from({length:7},(_,i)=>{const x=new Date(d);x.setDate(d.getDate()+i);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`})}
const dateLabel=(v)=>new Date(v+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'})
const num=(n)=>Math.round(n||0).toLocaleString('ru-RU')
const foodImage=(name='',id='')=>{
 const s=String(name).toLowerCase().replace(/ё/g,'е');
 const photo=(id)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=90`;
 const productImages={
  oats:photo('photo-1517673132405-a56a62b18caf'),
  buckwheat:'https://yastatic.net/avatars/get-grocery-goods/2750890/2f6a4f05-851a-429f-b67f-96704ff254ab/464x464-origin',
  rice:photo('photo-1516684732162-798a0062be99'),
  bulgur:'https://i.blogs.es/a91b84/bulgur-cocido/1024_2000.jpg',
  quinoa:'https://assets.ichkoche.at/image/17/166156.jpg?twic=v1%2Ffocus%3D50px50p%2Fcover%3D1200x630&v=5',
  millet:'https://yastatic.net/avatars/get-grocery-goods/2888787/2ccf8ecc-e1c7-458a-942e-ebe1fa1e2916/600x600?webp=true',
  pasta:'https://xn--80ad0albph3i.xn--p1ai/upload/thumbs/cb7/cb7d23648887aeac6dff19fbbbd34386.jpg',
  potato:'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=640&q=90',
  'sweet-potato':'https://images.unsplash.com/photo-1596097635121-14b63b7a0c19?auto=format&fit=crop&w=640&q=90',
  broccoli:'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=640&q=90',
  zucchini:photo('photo-1568584711271-6c929fb49b60'),
  tomato:photo('photo-1546094096-0df4bcaaa337'),
  cucumber:photo('photo-1604977042946-1eecc30f269e'),
  pepper:'https://spdy-flexg-main.flexgate.co.kr/data/goods/gksrud00/small/thum2/%28%EC%A0%95%29%EC%8D%B8%EB%84%A4%EC%9D%BC_01_20240502110624930_1.jpg',
  carrot:photo('photo-1445282768818-728615cc910a'),
  spinach:photo('photo-1576045057995-568f588f82fb'),
  'green-beans':'https://www.machebuoni.it/cdn/shop/products/FAGIOLINIALL_AGRO-1_c072b592-e43c-4bb7-a8d3-298cdcd7c677.jpg?v=1757228458',
  mushroom:photo('photo-1504545102780-26774c1bb073'),
  chicken:'https://stellaskitchenco.com/cdn/shop/files/Organic_Chicken_Breast.webp?v=1734563447&width=1445',
  'chicken-thigh':'https://eato.health/food-images/feast/act/chicken-dark-meat-thigh-only-enhanced-cooked-roasted-5683-1.webp',
  turkey:'https://cdn.foodstorm.com/429b9c8bc2194b098b22fdaa0204b9ca/images/6ee4506964034b509c03eac5f725ce44_720w.jpg',
  beef:photo('photo-1546833999-b9f581a1996d'),
  pork:'https://nutrimeals.ca/cdn/shop/files/Bulkporktenderloin.png?v=1775584106',
  egg:photo('photo-1525351484163-7529414344d8'),
  'egg-white':'https://popmenucloud.com/cdn-cgi/image/width%3D1920%2Cheight%3D1920%2Cformat%3Dauto%2Cfit%3Dscale-down/dcvnzyiq/e5ccef7d-ebb7-4312-8745-653eac514d5c.jpg',
  salmon:'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=640&q=90',
  trout:'https://cdn.gotujznami.com.pl/images/3129/a5cbfd64432c7278c6ea8fb8dc0a6752.jpg',
  cod:photo('photo-1519708227418-c8fd9a32b7a2'),
  tuna:'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=640&q=90',
  shrimp:'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=640&q=90',
  squid:photo('photo-1599487488170-d11ec9c172f0'),
  lentils:photo('photo-1515543904379-3d757afe72e4'),
  beans:'https://images.unsplash.com/photo-1551462147-ff29053bfc14?auto=format&fit=crop&w=640&q=90',
  chickpeas:photo('photo-1577805947697-89e18249d767'),
  hummus:photo('photo-1577805947697-89e18249d767'),
  banana:'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=640&q=90',
  apple:'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=640&q=90',
  orange:'https://images.unsplash.com/photo-1547514701-42782101795e?auto=format&fit=crop&w=640&q=90',
  pear:'https://www.biotization.com/assets/pear.png',
  avocado:'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=640&q=90',
  blueberry:photo('photo-1490474418585-ba9bad8fd0ea'),
  strawberry:photo('photo-1490474418585-ba9bad8fd0ea'),
  raspberry:photo('photo-1490474418585-ba9bad8fd0ea'),
  walnut:photo('photo-1508061253366-f7da158b6d46'),
  almond:photo('photo-1508061253366-f7da158b6d46'),
  'peanut-butter':photo('photo-1515543904379-3d757afe72e4'),
  chia:photo('photo-1515543904379-3d757afe72e4'),
  'olive-oil':'https://www.deandeluca.co.jp/img/goods/4/2000054800739_5_2000054800739_sub04.jpg',
  tahini:photo('photo-1577805947697-89e18249d767'),
  soy:photo('photo-1563636619-e9143da7973b'),
  'tomato-sauce':photo('photo-1546094096-0df4bcaaa337'),
  'whole-bread':'https://img.koket.se/standard-mega/fullkornsbrod-av-fyra-sadesslag.jpg',
  tortilla:'https://static-content.owner.com/funnel/images/4ffe90b0-b48a-43a6-94d5-10fa9991e7c6?v=9547738628'
 };
 if(productImages[id])return productImages[id];
 const photo=(id)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=90`;
 const images=[
  [/овсяная каша на воде/,photo('photo-1517673132405-a56a62b18caf')],
  [/гречка вареная/,'https://yastatic.net/avatars/get-grocery-goods/2750890/2f6a4f05-851a-429f-b67f-96704ff254ab/464x464-origin'],
  [/рис вареный/,photo('photo-1516684732162-798a0062be99')],
  [/пшенная каша на воде/,'https://yastatic.net/avatars/get-grocery-goods/2888787/2ccf8ecc-e1c7-458a-942e-ebe1fa1e2916/600x600?webp=true'],
  [/куриная грудка приготовленная/,'https://stellaskitchenco.com/cdn/shop/files/Organic_Chicken_Breast.webp?v=1734563447&width=1445'],
  [/куриное бедро без кожи/,photo('photo-1604503468506-a8da13d82791')],
  [/индейка приготовленная/,'https://cdn.foodstorm.com/429b9c8bc2194b098b22fdaa0204b9ca/images/6ee4506964034b509c03eac5f725ce44_720w.jpg'],
  [/свиная вырезка приготовленная/,'https://nutrimeals.ca/cdn/shop/files/Bulkporktenderloin.png?v=1775584106'],
  [/яичный белок/,'https://popmenucloud.com/cdn-cgi/image/width%3D1920%2Cheight%3D1920%2Cformat%3Dauto%2Cfit%3Dscale-down/dcvnzyiq/e5ccef7d-ebb7-4312-8745-653eac514d5c.jpg'],
  [/форель приготовленная/,'https://cdn.gotujznami.com.pl/images/3129/a5cbfd64432c7278c6ea8fb8dc0a6752.jpg'],
  [/чечевица вареная/,photo('photo-1515543904379-3d757afe72e4')],
  [/фасоль красная вареная/,'https://images.unsplash.com/photo-1551462147-ff29053bfc14?auto=format&fit=crop&w=640&q=90'],
  [/нут вареный/,photo('photo-1577805947697-89e18249d767')],
  [/груша/,'https://www.biotization.com/assets/pear.png'],
  [/оливковое масло/,'https://www.deandeluca.co.jp/img/goods/4/2000054800739_5_2000054800739_sub04.jpg'],
  [/греч.*сух|сух.*греч/,'https://www.g21-vitality.cz/fotoalbum/magazin/raw-chleb-bez-peceni-a-bez-lepku/pohanka.jpg'],
  [/греч|buckwheat/,photo('photo-1596560548464-f010549b84d7')],
  [/рис.*сух|сух.*рис|басмати|rice.*dry/,photo('photo-1586201375761-83865001e31c')],
  [/рис|rice/,photo('photo-1516684732162-798a0062be99')],
  [/овся|oat|porridge|каша/,photo('photo-1517673132405-a56a62b18caf')],
  [/булгур|bulgur/, 'https://i.blogs.es/a91b84/bulgur-cocido/1024_2000.jpg'],
  [/киноа|quinoa/, 'https://assets.ichkoche.at/image/17/166156.jpg?twic=v1%2Ffocus%3D50px50p%2Fcover%3D1200x630&v=5'],
  [/пшен|millet/, 'https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/medium/millet_porrige.jpg'],
  [/перлов|ячнев|barley/,photo('photo-1586201375761-83865001e31c')],
  [/кускус|couscous/,photo('photo-1516684732162-798a0062be99')],
  [/макарон|паста|спагет|pasta/, 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=640&q=90'],
  [/картоф|пюре|potato/, 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=640&q=90'],
  [/батат|sweet potato/, 'https://images.unsplash.com/photo-1596097635121-14b63b7a0c19?auto=format&fit=crop&w=640&q=90'],
  [/брокколи|broccoli/, 'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=640&q=90'],
  [/кабач|цуккин|zucchini/,photo('photo-1568584711271-6c929fb49b60')],
  [/помидор|томат|tomato/,photo('photo-1546094096-0df4bcaaa337')],
  [/огур|cucumber/,photo('photo-1604977042946-1eecc30f269e')],
  [/перец|pepper/,photo('photo-1563565375-f3fdfdbefa83')],
  [/морков|carrot/,photo('photo-1445282768818-728615cc910a')],
  [/шпинат|spinach/,photo('photo-1576045057995-568f588f82fb')],
  [/фасоль струч|стручков.*фасол|green bean/,photo('photo-1567375698348-5d9d5ae99de0')],
  [/шампиньон|гриб|mushroom/,photo('photo-1504545102780-26774c1bb073')],
  [/куриц|chicken|терияки/, 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=640&q=90'],
  [/индейк|turkey/,photo('photo-1604503468506-a8da13d82791')],
  [/говядин|тефтел|beef|стейк/,photo('photo-1546833999-b9f581a1996d')],
  [/свин|pork/,photo('photo-1432139555190-58524dae6a55')],
  [/яич|яйц|омлет|шакшук|egg/, 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=640&q=90'],
  [/лосос|форел|salmon|trout/, 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=640&q=90'],
  [/треск|cod|рыб|тунец|tuna|fish/,photo('photo-1519708227418-c8fd9a32b7a2')],
  [/кревет|shrimp/, 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=640&q=90'],
  [/кальмар|squid/,photo('photo-1599487488170-d11ec9c172f0')],
  [/чечевиц|lentil/,photo('photo-1515543904379-3d757afe72e4')],
  [/нут|хумус|chickpea|hummus/,photo('photo-1577805947697-89e18249d767')],
  [/фасоль красн|red bean/,photo('photo-1551462147-ff29053bfc14')],
  [/банан|banana/, 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=640&q=90'],
  [/яблок|apple/, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=640&q=90'],
  [/апельсин|orange/, 'https://images.unsplash.com/photo-1547514701-42782101795e?auto=format&fit=crop&w=640&q=90'],
  [/груш|pear/,photo('photo-1519996529931-28324d6a630e')],
  [/авокад|avocado/, 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=640&q=90'],
  [/ягод|черник|клубник|малин|berry/, 'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=640&q=90'],
  [/орех|миндал|walnut|almond/,photo('photo-1508061253366-f7da158b6d46')],
  [/чиа|кунжут|семен|tahini/,photo('photo-1515543904379-3d757afe72e4')],
  [/масло|olive oil/,photo('photo-1474979266404-7eaacbcd87c5')],
  [/соев.*напит|soy milk/,photo('photo-1563636619-e9143da7973b')],
  [/хлеб|тост|тортиль|лаваш|bread/, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=640&q=90'],
  [/салат|овощ|спарж|greens|vegetable/, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=640&q=90'],
  [/плов|pilaf/,photo('photo-1516684732162-798a0062be99')],
  [/котлет|meatball/,photo('photo-1604908176997-125f25cc6f3d')],
  [/терияки|азиатск/,photo('photo-1512058564366-18510be2db19')]
 ];
 const found=images.find(([re])=>re.test(s));
 return found?.[1]||'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=640&q=90';
}
function calcFood(food,amount){const k=amount/100;return {kcal:food.kcal*k,p:food.p*k,f:food.f*k,c:food.c*k}}
function normalizeState(raw={}){
 const saved=raw&&typeof raw==='object'?raw:{}
 const savedFoods=Array.isArray(saved.foods)?saved.foods:[]
 const retiredFoodIds=new Set(['buckwheat-dry','rice-dry'])
 return {...initialState,...saved,profile:{...initialState.profile,...(saved.profile||{})},reminders:{...initialState.reminders,...(saved.reminders||{})},foods:[...initialState.foods,...savedFoods.filter(f=>f&&!retiredFoodIds.has(f.id)&&(f.custom||!initialState.foods.some(seed=>seed.id===f.id)))],recipes:Array.isArray(saved.recipes)?saved.recipes:[],entries:Array.isArray(saved.entries)?saved.entries:[],plannedMeals:Array.isArray(saved.plannedMeals)?saved.plannedMeals:[],medicines:Array.isArray(saved.medicines)?saved.medicines:[],medicineLog:Array.isArray(saved.medicineLog)?saved.medicineLog:[],weightLog:Array.isArray(saved.weightLog)?saved.weightLog:initialState.weightLog,waterGoal:Number(saved.waterGoal)>0?Number(saved.waterGoal):initialState.waterGoal,theme:saved.designVersion===2?(saved.theme==='dark'?'dark':'light'):'light',designVersion:2}
}
function Panel({children,className='',id}){return <section id={id} className={`panel ${className}`}>{children}</section>}
function Progress({value,max,color='green'}){const pct=Math.min(100,max?value/max*100:0);return <div className="progress"><div className={`progressFill ${color}`} style={{width:`${pct}%`}}/></div>}
function WaterBottle({value=0,goal=2000}){
 const percent=Math.max(0,Math.min(100,(Number(value)||0)/Math.max(1,Number(goal)||2000)*100));
 const level=270-(165*percent/100);
 return <div className="heroBottle" role="img" aria-label={`Бутылка заполнена на ${Math.round(percent)} процентов`}>
  <svg viewBox="0 0 140 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
   <defs>
    <linearGradient id="bottleGlass" x1="0" x2="1" y1="0" y2="0">
     <stop offset="0" stopColor="#8fb9b5" stopOpacity=".42"/>
     <stop offset=".13" stopColor="#f8ffff" stopOpacity=".72"/>
     <stop offset=".34" stopColor="#c9e8e4" stopOpacity=".18"/>
     <stop offset=".72" stopColor="#ffffff" stopOpacity=".48"/>
     <stop offset="1" stopColor="#719d99" stopOpacity=".48"/>
    </linearGradient>
    <linearGradient id="bottleCap" x1="0" x2="1">
     <stop stopColor="#9b6538"/><stop offset=".25" stopColor="#e3b77b"/><stop offset=".55" stopColor="#f0ce99"/><stop offset="1" stopColor="#986239"/>
    </linearGradient>
    <linearGradient id="bottleNeck" x1="0" x2="1">
     <stop stopColor="#759d9c" stopOpacity=".65"/><stop offset=".25" stopColor="#f4ffff" stopOpacity=".8"/><stop offset=".7" stopColor="#c5e0dc" stopOpacity=".35"/><stop offset="1" stopColor="#668b89" stopOpacity=".7"/>
    </linearGradient>
    <linearGradient id="bottleWater" x1="0" x2="0" y1="0" y2="1">
     <stop offset="0" stopColor="#9be9e5" stopOpacity=".78"/><stop offset=".38" stopColor="#55bfc2" stopOpacity=".82"/><stop offset="1" stopColor="#16828e" stopOpacity=".92"/>
    </linearGradient>
    <clipPath id="bottleBodyClip">
     <path d="M49 75h42c1 10 5 16 15 25 12 11 17 22 17 37v110c0 19-11 29-29 31H46c-18-2-29-12-29-31V137c0-15 5-26 17-37 10-9 14-15 15-25z"/>
    </clipPath>
   </defs>
   <ellipse cx="70" cy="286" rx="39" ry="5" fill="#315653" opacity=".12"/>
   <g clipPath="url(#bottleBodyClip)">
    <rect className="heroBottleFillRect" x="16" y={level} width="108" height={275-level} fill="url(#bottleWater)"/>
    <path className="heroBottleWaterWave" d={`M17 ${level} Q37 ${level-5} 57 ${level} T97 ${level} T123 ${level} V${level+8} H17Z`} fill="#b9f4ed" fillOpacity=".72"/>
    <path d={`M17 ${level+7} Q42 ${level+1} 68 ${level+8} T123 ${level+7} V275 H17Z`} fill="#3baeb2" fillOpacity=".2"/>
   </g>
   <path d="M47 48h46v25c0 8 4 14 13 22 12 11 17 23 17 40v112c0 20-12 32-32 34H49c-20-2-32-14-32-34V135c0-12 5-24 17-36 9-8 13-16 13-26z" fill="url(#bottleGlass)" stroke="#668b87" strokeWidth="4"/>
   <path d="M52 51h36v22c0 11 5 18 15 27 9 9 14 20 14 35v111c0 17-9 26-26 28H49c-17-2-26-11-26-28V135c0-14 5-25 14-35 10-10 15-17 15-27z" fill="#e9f8f4" fillOpacity=".08" stroke="#f8ffff" strokeOpacity=".8" strokeWidth="2"/>
   <path d="M47 47h46v27H47z" fill="url(#bottleNeck)" stroke="#658a87" strokeWidth="3"/>
   <path d="M43 16q0-5 6-5h42q6 0 6 5v31H43z" fill="url(#bottleCap)" stroke="#9a7049" strokeWidth="2"/>
   <path d="M47 18v25M55 15v31M86 15v31M93 18v25" stroke="#fff0d6" strokeOpacity=".45" strokeWidth="2"/>
   <path d="M43 45h54v6H43z" fill="#6c8e8b" opacity=".75"/>
   <path d="M29 123v117q0 17 12 21" fill="none" stroke="#fff" strokeOpacity=".78" strokeWidth="5" strokeLinecap="round"/>
   <path d="M109 126v111q0 12-8 18" fill="none" stroke="#729b97" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round"/>
   <path d="M26 257q44 12 88 0" fill="none" stroke="#6b918d" strokeWidth="3" strokeOpacity=".65"/>
   <path d="M39 267q31 8 62 0" fill="none" stroke="#fff" strokeWidth="2" strokeOpacity=".8"/>
  </svg>
 </div>
}
function FluidIllustration({type}){
 return <svg className={`fluidIllustration ${type}`} viewBox="0 0 64 64" aria-hidden="true">
  <defs>
   <linearGradient id={`fluidGlass-${type}`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f2fff9" stopOpacity=".82"/><stop offset=".45" stopColor="#c9f4ed" stopOpacity=".28"/><stop offset="1" stopColor="#76bdb7" stopOpacity=".7"/></linearGradient>
   <linearGradient id={`fluidDrink-${type}`} x1="0" x2="0" y1="0" y2="1"><stop stopColor={type==="coffee"?"#a77b54":type==="tea"?"#d8b36c":type==="other"?"#f2a04b":"#8be2e2"}/><stop offset="1" stopColor={type==="coffee"?"#3a2419":type==="tea"?"#9c672f":type==="other"?"#a94e19":"#278c9c"}/></linearGradient>
  </defs>
  {type==="water"?<><path d="M20 13h24l-3 39q-9 7-18 0z" fill={`url(#fluidGlass-${type})`} stroke="#bce8e1" strokeWidth="2"/><path d="M19 31q13 4 26 0l-2 20q-11 6-22 0z" fill={`url(#fluidDrink-${type})`} opacity=".82"/><path d="M25 19l-2 27" stroke="#fff" strokeOpacity=".7" strokeWidth="2.5" strokeLinecap="round"/></>:type==="tea"?<><path d="M12 25h34v17q0 11-17 11T12 42z" fill={`url(#fluidGlass-${type})`} stroke="#d9eee6" strokeWidth="2"/><path d="M46 29h5q9 0 6 10-2 7-11 5" fill="none" stroke="#d9eee6" strokeWidth="3"/><path d="M15 31h28v11q0 8-14 8T15 42z" fill={`url(#fluidDrink-${type})`}/><path d="M23 18q-5-6 0-11M32 18q-5-6 0-11" stroke="#e6f4eb" strokeOpacity=".6" strokeWidth="2" fill="none" strokeLinecap="round"/></>:type==="coffee"?<><path d="M13 25h34v17q0 11-17 11T13 42z" fill={`url(#fluidGlass-${type})`} stroke="#e4eee6" strokeWidth="2"/><path d="M47 29h5q8 0 5 9-2 6-10 5" fill="none" stroke="#e4eee6" strokeWidth="3"/><path d="M16 31h28v10q0 8-14 8T16 41z" fill={`url(#fluidDrink-${type})`}/><ellipse cx="30" cy="30" rx="14" ry="3" fill="#d5b18c"/><path d="M24 30q6-5 12 0" fill="none" stroke="#fff0d6" strokeWidth="1.5"/></>:<><path d="M20 13h24l-3 39q-9 7-18 0z" fill={`url(#fluidGlass-${type})`} stroke="#e9e2d4" strokeWidth="2"/><path d="M18 29q13 4 28 0l-2 22q-11 6-23 0z" fill={`url(#fluidDrink-${type})`}/><path d="M25 19l-2 27" stroke="#fff" strokeOpacity=".65" strokeWidth="2.5" strokeLinecap="round"/><path d="M36 17l8-8" stroke="#79c78d" strokeWidth="3" strokeLinecap="round"/></>}
 </svg>
}
function SmartSelect({value,onChange,children,disabled=false}) {
 const [open,setOpen]=useState(false)
 const [menuStyle,setMenuStyle]=useState({})
 const [menuTheme,setMenuTheme]=useState('dark')
 const wrapRef=useRef(null)
 const buttonRef=useRef(null)
 const menuRef=useRef(null)
 const close=()=>setOpen(false)
 const placeMenu=()=>{
  const rect=buttonRef.current?.getBoundingClientRect()
  if(!rect)return
  const appRoot=wrapRef.current?.closest('.app')
  setMenuTheme(appRoot?.classList.contains('light')?'light':'dark')
  const top=Math.round(rect.bottom+window.scrollY+6)
  const left=Math.round(rect.left+window.scrollX)
  const available=Math.max(120,window.innerHeight-rect.bottom-18)
  setMenuStyle({position:'absolute',top,left,width:Math.round(rect.width),maxHeight:`min(260px, ${available}px)`})
 }
 useEffect(()=>{
  if(!open)return
  placeMenu()
  const outside=(event)=>{
   if(!wrapRef.current?.contains(event.target)&&!menuRef.current?.contains(event.target))close()
  }
  document.addEventListener('pointerdown',outside,true)
  window.addEventListener('resize',placeMenu)
  window.addEventListener('sgfood:close-selects',close)
  return()=>{
   document.removeEventListener('pointerdown',outside,true)
   window.removeEventListener('resize',placeMenu)
   window.removeEventListener('sgfood:close-selects',close)
  }
 },[open])
 const options=React.Children.toArray(children).filter(child=>React.isValidElement(child)&&child.type==='option').map((child,index)=>({
  value:child.props.value!==undefined?String(child.props.value):String(child.props.children??''),
  label:child.props.children,
  disabled:!!child.props.disabled,
  key:child.key??index
 }))
 const current=options.find(option=>option.value===String(value))||options[0]
 return <div ref={wrapRef} className={`sgSelectWrap${open?' isOpen':''}`}>
  <button ref={buttonRef} type="button" className="sgSelect" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
   <span>{current?.label??'Выбрать'}</span><span className="sgSelectChevron" aria-hidden="true">⌄</span>
  </button>
  {open&&createPortal(
   <div ref={menuRef} className={`sgSelectMenu theme-${menuTheme}`} role="listbox" style={menuStyle}>
    {options.map(option=><button type="button" role="option" aria-selected={String(value)===option.value} key={option.key} disabled={option.disabled} className={`sgSelectOption${String(value)===option.value?' selected':''}`} onClick={()=>{onChange?.({target:{value:option.value}});close()}}>
     {option.label}
    </button>)}
   </div>,
   document.body
  )}
 </div>
}

function App(){
 const [data,setData]=useState(initialState),[ready,setReady]=useState(false),[clock,setClock]=useState(new Date()),[tab,setTab]=useState('home'),[query,setQuery]=useState(''),[amount,setAmount]=useState('100'),[selected,setSelected]=useState(null),[meal,setMeal]=useState('Завтрак'),[showAdd,setShowAdd]=useState(false),[waterInput,setWaterInput]=useState('250'),[fluidType,setFluidType]=useState('water'),[notice,setNotice]=useState('')
 const [planDate,setPlanDate]=useState(weekDates()[0]),[planMeal,setPlanMeal]=useState('Завтрак'),[planName,setPlanName]=useState(''),[planKcal,setPlanKcal]=useState('')
 const [medName,setMedName]=useState(''),[medDose,setMedDose]=useState(''),[medTime,setMedTime]=useState('09:00'),[medFrequency,setMedFrequency]=useState('Ежедневно')
 const [mealReminderTime,setMealReminderTime]=useState(initialState.reminders.mealTime),[waterReminderTime,setWaterReminderTime]=useState(initialState.reminders.waterTime)
 const [catalogQuery,setCatalogQuery]=useState(''),[catalogCategory,setCatalogCategory]=useState('Все'),[newFoodName,setNewFoodName]=useState(''),[newFoodCategory,setNewFoodCategory]=useState('Прочее'),[newFoodKcal,setNewFoodKcal]=useState(''),[newFoodP,setNewFoodP]=useState(''),[newFoodF,setNewFoodF]=useState(''),[newFoodC,setNewFoodC]=useState(''),[newFoodUnit,setNewFoodUnit]=useState('g')
 const [recipeName,setRecipeName]=useState(''),[recipeServings,setRecipeServings]=useState('1'),[recipeFoodId,setRecipeFoodId]=useState(''),[recipeAmount,setRecipeAmount]=useState('100'),[recipeItems,setRecipeItems]=useState([]),[language,setLanguage]=useState('ru'),[menuVariant,setMenuVariant]=useState('1')
 useEffect(()=>{readState(initialState).then(d=>{const migrated=normalizeState(d);setData(migrated);setMealReminderTime(migrated.reminders.mealTime||'09:00');setWaterReminderTime(migrated.reminders.waterTime||'12:00');setReady(true)}).catch(()=>{setData(normalizeState(initialState));setReady(true)})},[])
 useEffect(()=>{if(ready)writeState({...data,language})},[data,ready,language])
 useEffect(()=>{try{const saved=localStorage.getItem('sgfood-language');if(saved==='en'||saved==='ru')setLanguage(saved)}catch{}},[])
 useEffect(()=>{try{localStorage.setItem('sgfood-language',language);document.documentElement.lang=language}catch{}},[language])
 useEffect(()=>{
  const viewport=window.visualViewport
  if(!viewport)return
  const normalHeight=viewport.height
  let keyboardWasOpen=false
  const handleViewportResize=()=>{
   const keyboardOpen=viewport.height<normalHeight-100
   if(keyboardOpen)keyboardWasOpen=true
   if(keyboardWasOpen&&!keyboardOpen){
    const active=document.activeElement
    if(active instanceof HTMLElement&&active.closest('.app')&&/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))active.blur()
    keyboardWasOpen=false
   }
  }
  viewport.addEventListener('resize',handleViewportResize)
  return()=>viewport.removeEventListener('resize',handleViewportResize)
 },[])
 const goal=useMemo(()=>targets(data.profile),[data.profile])
 const t=(ru,en)=>language==='ru'?ru:en
 const greetingPeriod=clock.getHours()<5?'evening':clock.getHours()<12?'morning':clock.getHours()<18?'day':'evening'
 const greetingName=data.profile?.name?.trim()||'Анастасия'
 const greeting=language==='ru'?({morning:`Доброе утро, ${greetingName}`,day:`Добрый день, ${greetingName}`,evening:`Добрый вечер, ${greetingName}`}[greetingPeriod]):({morning:`Good morning, ${greetingName}`,day:`Good afternoon, ${greetingName}`,evening:`Good evening, ${greetingName}`}[greetingPeriod])
 useEffect(()=>{const timer=setInterval(()=>setClock(new Date()),60000);return()=>clearInterval(timer)},[])
 const applyWeeklyMenu=()=>{const preset=weeklyMenus[menuVariant];const dates=weekDates();const planned=preset.flatMap((day,i)=>day.map(item=>({id:crypto.randomUUID(),date:dates[i],meal:item.name,name:item.title,kcal:item.kcal||0,items:item.items,sourceMenu:menuVariant,dayIndex:i,weightNote:menuVariant==='2'?'Все граммовки мяса, рыбы, круп и овощей указаны в готовом виде, если не указано иное.':'Вес продуктов указан в меню; сухой вес отмечен отдельно.'})));update({plannedMeals:[...(data.plannedMeals||[]).filter(x=>!x.sourceMenu),...planned]});setNotice(t('Меню добавлено в план на 7 дней','7-day menu added to planner'))}
 const entries=data.entries.filter(x=>x.date===today())
 const days=weekDates()
 const todaysWater=(data.waterDate===today()?Number(data.water||0):0)
 const todaysFluids=data.fluidDate===today()?(data.fluidBreakdown||{}):{}
 const totals=entries.reduce((a,e)=>({kcal:a.kcal+e.kcal,p:a.p+e.p,f:a.f+e.f,c:a.c+e.c}),{kcal:0,p:0,f:0,c:0})
 const macroTotal=totals.p+totals.f+totals.c;const macroShares=macroTotal?{p:totals.p/macroTotal*100,f:totals.f/macroTotal*100,c:totals.c/macroTotal*100}:{p:33.3,f:33.3,c:33.4}
 const pct=Math.min(100,totals.kcal/goal.kcal*100)
 const analytics=(count)=>Array.from({length:count},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(count-1-i));const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');const day=data.entries.filter(e=>e.date===key);return {date:key.slice(5),kcal:Math.round(day.reduce((a,e)=>a+e.kcal,0)),p:Math.round(day.reduce((a,e)=>a+e.p,0)),f:Math.round(day.reduce((a,e)=>a+e.f,0)),c:Math.round(day.reduce((a,e)=>a+e.c,0))}})
 const weeklyAnalytics=analytics(7),monthlyAnalytics=analytics(30)
 const weeklyAvg=Math.round(weeklyAnalytics.reduce((a,d)=>a+d.kcal,0)/7),monthlyAvg=Math.round(monthlyAnalytics.reduce((a,d)=>a+d.kcal,0)/30)
 useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(''),3000);return()=>window.clearTimeout(timer)},[notice])
 const update=(patch)=>setData(d=>({...d,...patch}))
 const addEntry=()=>{const quantity=Number(amount);if(!selected||!Number.isFinite(quantity)||quantity<=0){setNotice('Укажи количество больше нуля');return}const v=calcFood(selected,quantity);setData(d=>({...d,entries:[...d.entries,{id:crypto.randomUUID(),date:today(),meal,foodId:selected.id,name:selected.name,amount:quantity,unit:selected.unit||'g',...v}]}));setShowAdd(false);setSelected(null);setAmount('100');setNotice('Добавлено в дневник')}
 const addPlannedToDiary=(planned)=>{if(!planned)return;const entry={id:crypto.randomUUID(),date:today(),meal:planned.meal||meal,foodId:planned.id,name:planned.name,amount:1,unit:'portion',kcal:Number(planned.kcal)||0,p:Number(planned.p)||0,f:Number(planned.f)||0,c:Number(planned.c)||0,plannedMeal:true,sourcePlanId:planned.id};setData(d=>({...d,entries:[...d.entries,entry]}));setShowAdd(false);setSelected(null);setNotice('Целое блюдо добавлено в дневник')}
 const addWater=()=>{const quantity=Number(waterInput);if(!Number.isFinite(quantity)||quantity<=0||quantity>5000){setNotice('Укажи объём напитка от 1 до 5000 мл');return}const breakdown={...todaysFluids,[fluidType]:(Number(todaysFluids[fluidType])||0)+quantity};update({water:todaysWater+quantity,waterDate:today(),fluidBreakdown:breakdown,fluidDate:today()});setNotice(({water:'Вода добавлена',tea:'Чай добавлен',coffee:'Кофе добавлен',other:'Напиток добавлен'})[fluidType])}
 const resetWater=()=>update({water:0,waterDate:today(),fluidBreakdown:{},fluidDate:today()})
 const addPlannedMeal=()=>{if(!planName.trim())return;update({plannedMeals:[...(data.plannedMeals||[]),{id:crypto.randomUUID(),date:planDate,meal:planMeal,name:planName.trim(),kcal:Number(planKcal)||0}]});setPlanName('');setPlanKcal('');setNotice('Блюдо добавлено в план')}
 const removePlannedMeal=id=>update({plannedMeals:(data.plannedMeals||[]).filter(x=>x.id!==id)})
 const addMedicine=()=>{if(!medName.trim()||!medDose.trim())return;update({medicines:[...(data.medicines||[]),{id:crypto.randomUUID(),name:medName.trim(),dose:medDose.trim(),time:medTime,frequency:medFrequency,active:true}]});setMedName('');setMedDose('');setNotice('Лекарство добавлено')}
 const removeMedicine=id=>update({medicines:(data.medicines||[]).filter(x=>x.id!==id)})
 const addCustomFood=()=>{if(!newFoodName.trim()||![newFoodKcal,newFoodP,newFoodF,newFoodC].every(v=>v!==''&&Number.isFinite(Number(v)))){setNotice('Заполни название, калории и все значения БЖУ');return}const food={id:crypto.randomUUID(),name:newFoodName.trim(),category:newFoodCategory,kcal:Number(newFoodKcal),p:Number(newFoodP),f:Number(newFoodF),c:Number(newFoodC),unit:newFoodUnit,custom:true};update({foods:[...data.foods,food]});setNewFoodName('');setNewFoodKcal('');setNewFoodP('');setNewFoodF('');setNewFoodC('');setNotice('Продукт добавлен в каталог')}
 const removeCustomFood=id=>update({foods:data.foods.filter(f=>f.id!==id||!f.custom)})
 const addRecipeIngredient=()=>{const f=data.foods.find(x=>x.id===recipeFoodId),quantity=Number(recipeAmount);if(!f||!Number.isFinite(quantity)||quantity<=0){setNotice('Выбери продукт и укажи количество больше нуля');return}setRecipeItems(items=>[...items,{foodId:f.id,name:f.name,amount:quantity,unit:f.unit||'g',...calcFood(f,quantity)}]);setRecipeFoodId('')}
 const recipeTotals=recipeItems.reduce((a,x)=>({kcal:a.kcal+x.kcal,p:a.p+x.p,f:a.f+x.f,c:a.c+x.c}),{kcal:0,p:0,f:0,c:0})
 const saveRecipe=()=>{if(!recipeName.trim()||!recipeItems.length){setNotice('Добавь название и хотя бы один ингредиент');return}const servings=Math.max(1,Number(recipeServings)||1);const recipe={id:crypto.randomUUID(),name:recipeName.trim(),items:recipeItems,total:recipeTotals,servings,perServing:{kcal:recipeTotals.kcal/servings,p:recipeTotals.p/servings,f:recipeTotals.f/servings,c:recipeTotals.c/servings},createdAt:new Date().toISOString()};update({recipes:[...(data.recipes||[]),recipe]});setRecipeName('');setRecipeServings('1');setRecipeItems([]);setNotice('Рецепт сохранён')}
 const addRecipeToDiary=(recipe)=>{setData(d=>({...d,entries:[...d.entries,{id:crypto.randomUUID(),date:today(),meal,foodId:recipe.id,name:recipe.name,amount:1,unit:'portion',kcal:(recipe.perServing?.kcal??recipe.total.kcal/(recipe.servings||1)),p:(recipe.perServing?.p??recipe.total.p/(recipe.servings||1)),f:(recipe.perServing?.f??recipe.total.f/(recipe.servings||1)),c:(recipe.perServing?.c??recipe.total.c/(recipe.servings||1)),recipe:true}]}));setNotice('Блюдо добавлено в дневник')}
 const removeRecipe=id=>update({recipes:(data.recipes||[]).filter(r=>r.id!==id)})
 const requestNotifications=async()=>{if(!('Notification' in window)){setNotice('Браузер не поддерживает уведомления');return}const permission=await Notification.requestPermission();setNotice(permission==='granted'?'Уведомления разрешены':'Разрешение на уведомления не получено')}
 useEffect(()=>{const timer=setInterval(()=>{if(!('Notification' in window)||Notification.permission!=='granted')return;const now=new Date(),hhmm=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`,key=`${today()}-${hhmm}`;const weekday=now.getDay();const due=(data.medicines||[]).filter(m=>m.active&&data.reminders?.medicine&&m.time===hhmm&&(m.frequency==='Ежедневно'||(m.frequency==='По будням'&&weekday>=1&&weekday<=5)||(m.frequency==='По выходным'&&(weekday===0||weekday===6))));if(due.length&&localStorage.getItem('sgfood-med-'+key)!=='1'){due.forEach(m=>new Notification('SGFood · Пора принять лекарство',{body:`${m.name} — ${m.dose}`}));localStorage.setItem('sgfood-med-'+key,'1')}if(data.reminders?.meals&&hhmm===mealReminderTime&&localStorage.getItem('sgfood-meal-'+key)!=='1'){new Notification('SGFood · Время приёма пищи',{body:'Не забудь отметить свой приём пищи.'});localStorage.setItem('sgfood-meal-'+key,'1')}if(data.reminders?.water&&hhmm===waterReminderTime&&localStorage.getItem('sgfood-water-'+key)!=='1'){new Notification('SGFood · Время попить воды',{body:'Сделай паузу и выпей воды по жажде.'});localStorage.setItem('sgfood-water-'+key,'1')}},15000);return()=>clearInterval(timer)},[data.medicines,data.reminders,mealReminderTime,waterReminderTime])
 const changeProfile=(key,value)=>{if(key==='goal'){const pace=value==='gain'?0.2:0.5;update({profile:{...data.profile,goal:value,pace}});return}update({profile:{...data.profile,[key]:value}})}
 const validateProfileField=(key)=>{const limits={age:[14,100],height:[100,230],weight:[30,350],goalWeight:[30,350]};if(!limits[key])return;const [min,max]=limits[key],value=Number(data.profile[key]);if(!Number.isFinite(value)||value<min||value>max){setNotice(`Проверь значение: допустимый диапазон ${min}–${max}`);setData(d=>({...d,profile:{...d.profile,[key]:initialState.profile[key]}}));return}setData(d=>({...d,profile:{...d.profile,[key]:value}}))}
 const downloadBackup=()=>{const stamp=new Date().toISOString();exportJSON({...data,lastBackup:stamp});update({lastBackup:stamp})}
 const handleImport=async e=>{const file=e.target.files?.[0];if(!file)return;try{const d=await importJSON(file);setData(normalizeState(d));setNotice('Резервная копия восстановлена')}catch(err){setNotice(err.message||'Не удалось восстановить резервную копию')}finally{e.target.value=''}}
 const addWeight=()=>{const raw=prompt('Укажи текущий вес, кг',data.profile.weight);if(raw===null)return;const v=Number(raw);if(!Number.isFinite(v)||v<30||v>350){setNotice('Укажи вес от 30 до 350 кг');return}setData(d=>({...d,profile:{...d.profile,weight:v},weightLog:[...d.weightLog.filter(x=>x.date!==today()),{date:today(),weight:v}].sort((a,b)=>a.date.localeCompare(b.date))}));setNotice('Вес сохранён')}
 const filtered=data.foods.filter(f=>f.name.toLowerCase().includes(query.toLowerCase()))
 const grouped=['Завтрак','Обед','Ужин','Перекус']
 if(!ready)return <div className="loading">SG<span>Food</span><i/></div>
 return <div className={`app ${data.theme==='light'?'light':''}`}>
  <header className="topbar"><div className="brand"><span className="brandMarkWrap"><img className="brandMark" src="/sgfood-logo-original.png" alt="SGFood"/></span><div><b>SGFood</b><small>PERSONAL NUTRITION</small></div></div><button className="iconBtn" onClick={()=>update({theme:data.theme==='dark'?'light':'dark'})}>{data.theme==='dark'?<Sun/>:<Moon/>}</button></header>
  <main>
   <AnimatePresence mode="wait">
   {tab==='home'&&<motion.div key="home" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}}>
    <div className="hello"><div><p className="greeting">{greeting}</p><p className="eyebrow">{new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})}</p><h1>Твой день,<br/><em>в твоём ритме.</em></h1></div><button type="button" className="heroFood" aria-label="Открыть баланс жидкости" onClick={()=>document.getElementById("fluid-balance-panel")?.scrollIntoView({behavior:"smooth",block:"center"})}><WaterBottle value={todaysWater} goal={data.waterGoal}/></button></div>
    <Panel className="caloriePanel"><div className="panelHead"><div><span className="eyebrow">ДНЕВНАЯ ЦЕЛЬ</span><h2>{num(totals.kcal)} <small>/ {num(goal.kcal)} ккал</small></h2></div><div className="ring" style={{'--progress':`${pct}%`}}><div><b>{Math.round(pct)}%</b><small>дня</small></div></div></div><Progress value={totals.kcal} max={goal.kcal}/><div className="remaining">{num(Math.max(0,goal.kcal-totals.kcal))} ккал осталось</div><div className="macros">{[['Белки',totals.p,goal.protein,'#72b98a'],['Жиры',totals.f,goal.fat,'#d9b45c'],['Углеводы',totals.c,goal.carbs,'#d77d79']].map(([n,v,m,c])=><div key={n}><div className="macroTop"><span>{n}</span><b>{Math.round(v)} / {m} г</b></div><div className="miniTrack"><i style={{width:`${Math.min(100,v/m*100)}%`,background:c}}/></div></div>)}</div></Panel>
    <div className="sectionTitle"><h3>{t("Тарелка дня","Daily plate")}</h3><span>{t("распределение БЖУ","macro balance")}</span></div>
    <Panel className="platePanel">
      <div className="macroPlateRow">
        <div className="macroPlate" style={{background:`conic-gradient(#79b88c 0 ${macroShares.p}%, #d9b45c ${macroShares.p}% ${macroShares.p+macroShares.f}%, #d77d79 ${macroShares.p+macroShares.f}% 100%)`}}>
          <div className="macroPlateCore"><b>{Math.round(totals.kcal)}</b><small>ккал</small></div>
        </div>
        <div className="macroLegend">
          <span><i className="pDot"/> {t("Белки","Protein")} · {Math.round(totals.p)} г</span>
          <span><i className="fDot"/> {t("Жиры","Fat")} · {Math.round(totals.f)} г</span>
          <span><i className="cDot"/> {t("Углеводы","Carbs")} · {Math.round(totals.c)} г</span>
        </div>
      </div>
      <div className="platePanelInner">
        <div className="plateWrap">
          <div className="plate" style={{'--fill':`${pct}%`}}><div className="plateInner"><span>{Math.round(pct)}%</span><small>цели</small></div></div>
          <div className="plateCopy"><b>{pct>=95?'Цель почти достигнута':pct>=50?'Хороший темп':'Начни с первого приёма пищи'}</b><p>Добавляй продукты — тарелка будет заполняться по мере выполнения дневной цели.</p><button className="textBtn" onClick={()=>{setTab('food');setShowAdd(true)}}>Добавить еду <ChevronRight size={16}/></button></div>
        </div>
      </div>
    </Panel>
    <div className="sectionTitle"><h3>{t("Баланс жидкости","Fluid balance")}</h3><span>цель {num(data.waterGoal)} мл</span></div><Panel id="fluid-balance-panel" className="waterPanel"><div className="waterTop"><div className="waterIcon"><Droplets/></div><div><b>{num(todaysWater)} мл</b><small>{t("выпито сегодня","consumed today")}</small></div><div className="waterPercent">{Math.round(todaysWater/Math.max(1,Number(data.waterGoal)||2000)*100)}%</div></div><Progress value={todaysWater} max={data.waterGoal} color="blue"/><div className="fluidTypes">{[{id:"water",label:"Вода"},{id:"tea",label:"Чай"},{id:"coffee",label:"Кофе"},{id:"other",label:"Другое"}].map(x=><button key={x.id} className={fluidType===x.id?"active":""} onClick={()=>setFluidType(x.id)}><FluidIllustration type={x.id}/><span>{t(x.label,({water:"Water",tea:"Tea",coffee:"Coffee",other:"Other"})[x.id])}</span><small>{num(todaysFluids[x.id]||0)} мл</small></button>)}</div><div className="waterActions"><input value={waterInput} onChange={e=>setWaterInput(e.target.value)} inputMode="numeric" aria-label={t("Объём напитка","Drink volume")}/><span>мл</span><button className="primary small" onClick={addWater}>{t("Добавить","Add")}</button><button className="quiet" onClick={resetWater}>{t("Сброс","Reset")}</button></div><div className="fluidBreakdown">{[{id:"water",label:"Вода"},{id:"tea",label:"Чай"},{id:"coffee",label:"Кофе"},{id:"other",label:"Другое"}].filter(x=>(Number(todaysFluids[x.id])||0)>0).map(x=><span key={x.id}>{t(x.label,({water:"Water",tea:"Tea",coffee:"Coffee",other:"Other"})[x.id])}: {num(todaysFluids[x.id])} мл</span>)}</div></Panel>
    <div className="sectionTitle"><h3>Сегодня</h3><button className="textBtn" onClick={()=>setTab('food')}>Весь дневник <ChevronRight size={15}/></button></div>
    <div className="mealList">{grouped.map(m=>{const list=entries.filter(e=>e.meal===m);return <Panel key={m} className="mealCard"><div className="mealHead"><div><span className="mealDot"/><b>{m}</b><small>{list.length?`${list.length} продукта(ов)`:'Пока пусто'}</small></div><b>{num(list.reduce((s,e)=>s+e.kcal,0))} <small>ккал</small></b></div>{list.map(e=><div className="entryLine diaryFoodLine" key={e.id}><img className="foodThumb" src={foodImage(e.name)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.opacity="0"}}/><span>{e.name} · {e.recipe?'1 порция':`${e.amount} ${e.unit==='ml'?'мл':'г'}`}</span><b>{num(e.kcal)} ккал</b></div>)}<button className="addLine" onClick={()=>{setMeal(m);setShowAdd(true)}}><Plus size={16}/> Добавить продукт</button></Panel>})}</div>
   </motion.div>}
   {tab==='food'&&<motion.div key="food" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}><p className="eyebrow">ДНЕВНИК ПИТАНИЯ</p><h1>Что сегодня<br/><em>на тарелке?</em></h1><Panel><div className="panelHead"><div><span className="eyebrow">ИТОГО ЗА ДЕНЬ</span><h2>{num(totals.kcal)} <small>ккал</small></h2></div><button className="primary" onClick={()=>setShowAdd(true)}><Plus size={17}/> Добавить</button></div>{grouped.map(m=><div className="foodGroup" key={m}><div className="mealHead"><b>{m}</b><span>{num(entries.filter(e=>e.meal===m).reduce((s,e)=>s+e.kcal,0))} ккал</span></div>{entries.filter(e=>e.meal===m).map(e=><div className="entryLine diaryFoodLine" key={e.id}><img className="foodThumb" src={foodImage(e.name)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.opacity="0"}}/><span>{e.name} · {e.recipe?'1 порция':`${e.amount} ${e.unit==='ml'?'мл':'г'}`}</span><b>{num(e.kcal)} ккал</b><button className="remove" onClick={()=>update({entries:data.entries.filter(x=>x.id!==e.id)})}><Trash2 size={15}/></button></div>)}<button className="addLine" onClick={()=>{setMeal(m);setShowAdd(true)}}><Plus size={15}/> Добавить в {m.toLowerCase()}</button></div>)}</Panel><Panel className="medicineDiary"><div className="panelHead"><div><span className="eyebrow">ЗАБОТА О СЕБЕ</span><h3>Запланированные лекарства</h3><small>Отмечай приём после того, как выпил лекарство.</small></div><Pill/></div>{(data.medicines||[]).filter(m=>m.active!==false&&(m.frequency==='Ежедневно'||(m.frequency==='По будням'&&new Date().getDay()>=1&&new Date().getDay()<=5)||(m.frequency==='По выходным'&&(new Date().getDay()===0||new Date().getDay()===6)))).length===0?<p className="muted medicineEmpty">Нет запланированных лекарств. Добавь препараты во вкладке «Ещё».</p>:(data.medicines||[]).filter(m=>m.active!==false&&(m.frequency==='Ежедневно'||(m.frequency==='По будням'&&new Date().getDay()>=1&&new Date().getDay()<=5)||(m.frequency==='По выходным'&&(new Date().getDay()===0||new Date().getDay()===6)))).sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(m=>{const taken=(data.medicineLog||[]).some(x=>x.date===today()&&x.medicineId===m.id&&x.taken);return <label className={`medicineCheck ${taken?'taken':''}`} key={m.id}><input type="checkbox" checked={taken} onChange={e=>update({medicineLog:[...(data.medicineLog||[]).filter(x=>!(x.date===today()&&x.medicineId===m.id)),...(e.target.checked?[{date:today(),medicineId:m.id,taken:true,markedAt:new Date().toISOString()}]:[])]})}/><span className="medicineCheckText"><b>{m.name}</b><small>{m.dose} <i>·</i> {m.time}</small></span><strong>{taken?'Принято':'Отметить'}</strong></label>})}</Panel></motion.div>}
   {tab==='plan'&&<motion.div key="plan" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}><p className="eyebrow">ПЛАНИРОВАНИЕ</p><h1>Твоя неделя<br/><em>в балансе.</em></h1><Panel><div className="panelHead"><div><b>{t('Готовые меню','Meal plans')}</b><small>{t('14 дней · состав и граммовки из твоего документа','14 days · ingredients and portions from your document')}</small></div><CalendarDays/></div><div className="formGrid"><label>{t('Рацион','Menu')}<SmartSelect value={menuVariant} onChange={e=>setMenuVariant(e.target.value)}><option value="1">{t('Неделя №1','Week 1')}</option><option value="2">{t('Неделя №2','Week 2')}</option></SmartSelect></label><div className="menuApply"><button className="primary full" onClick={applyWeeklyMenu}>{t('Добавить в план','Add to planner')}</button></div></div>{menuVariant==='1'?<small className="muted">Ориентировочная калорийность приёмов пищи указана в исходном меню. Суточная цель приложения рассчитывается отдельно по профилю.</small>:<small className="muted">В исходном меню калорийность отдельных приёмов пищи не указана; приложение не подставляет вымышленные значения. Все веса — готовые, кроме явно отмеченных сухих.</small>}</Panel><Panel><div className="panelHead"><div><b>Календарь питания</b><small>Выбери день недели</small></div><CalendarDays/></div><div className="weekStrip">{days.map(d=><button key={d} className={planDate===d?'dayPick active':'dayPick'} onClick={()=>setPlanDate(d)}><small>{new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'short'})}</small><b>{d.slice(-2)}</b></button>)}</div><div className="planDateTitle">{dateLabel(planDate)}</div>{['Завтрак','Обед','Ужин','Перекус'].map(m=><div className="plannedMeal" key={m}><div className="mealHead"><b>{m}</b><small>{(data.plannedMeals||[]).filter(x=>x.date===planDate&&x.meal===m).reduce((a,x)=>a+x.kcal,0)} ккал</small></div>{(data.plannedMeals||[]).filter(x=>x.date===planDate&&x.meal===m).map(x=><div className="entryLine plannedFoodLine" key={x.id}><img className="foodThumb" src={foodImage(x.name)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.opacity="0"}}/><span>{x.name}{x.items?.length>0&&<details className="plannedDetails"><summary>Состав и граммовки</summary><ul>{x.items.map((item,i)=><li key={i}>{item}</li>)}</ul><small>{x.weightNote}</small></details>}</span><b>{x.kcal?`${x.kcal} ккал`:'—'}</b>{x.date===today()&&<button className="secondary" onClick={()=>{setMeal(x.meal||m);addPlannedToDiary(x)}}>В дневник</button>}<button className="remove" onClick={()=>removePlannedMeal(x.id)}><Trash2 size={14}/></button></div>)}</div>)}</Panel><Panel><b>Добавить блюдо в план</b><label className="field">День<SmartSelect value={planDate} onChange={e=>setPlanDate(e.target.value)}>{days.map(d=><option key={d} value={d}>{dateLabel(d)}</option>)}</SmartSelect></label><label className="field">Приём пищи<SmartSelect value={planMeal} onChange={e=>setPlanMeal(e.target.value)}>{['Завтрак','Обед','Ужин','Перекус'].map(m=><option key={m}>{m}</option>)}</SmartSelect></label><label className="field">Название блюда<div className="inputUnit"><input value={planName} onChange={e=>setPlanName(e.target.value)} placeholder="Например, курица с гречкой"/></div></label><label className="field">Калорийность, ккал<div className="inputUnit"><input type="number" value={planKcal} onChange={e=>setPlanKcal(e.target.value)} placeholder="Например, 520"/></div></label><button className="primary full" onClick={addPlannedMeal}><Plus size={16}/> Добавить в неделю</button></Panel><Panel><b>План и факт</b><p className="muted">Запланированные блюда хранятся отдельно от дневника съеденного. Когда наступит день, добавляй фактические продукты в дневник питания.</p><button className="secondary full" onClick={()=>setTab('food')}>Открыть дневник питания</button></Panel></motion.div>}
   {tab==='catalog'&&<motion.div key="catalog" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}}>
    <p className="eyebrow">БАЗА ПРОДУКТОВ И РЕЦЕПТОВ</p><h1>Твои продукты,<br/><em>твои сочетания.</em></h1>
    <Panel><div className="panelHead"><div><b>Каталог продуктов</b><small>{data.foods.length} позиций · значения на 100 г/мл</small></div><Apple/></div>
     <div className="searchBox"><Search size={17}/><input placeholder="Поиск продукта..." value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)}/></div>
     <div className="categoryChips">{['Все',...new Set(data.foods.map(f=>f.category))].map(c=><button key={c} className={catalogCategory===c?'chip active':'chip'} onClick={()=>setCatalogCategory(c)}>{c}</button>)}</div>
     {data.foods.filter(f=>(catalogCategory==='Все'||f.category===catalogCategory)&&f.name.toLowerCase().includes(catalogQuery.toLowerCase())).map(f=><div className="catalogFood" key={f.id}><img className="catalogThumb" src={foodImage(f.name,f.id)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.opacity="0"}}/><div><b>{f.name}</b><small>{f.category} · Б {f.p} г · Ж {f.f} г · У {f.c} г</small></div><div className="catalogRight"><b>{f.kcal}</b><small>ккал</small>{f.custom&&<button className="remove" onClick={()=>removeCustomFood(f.id)} aria-label="Удалить продукт"><Trash2 size={14}/></button>}</div></div>)}
    </Panel>
    <Panel><b>Добавить свой продукт</b><p className="muted">Укажи пищевую ценность с упаковки на 100 г или 100 мл.</p>
     <label className="field">Название<div className="inputUnit"><input value={newFoodName} onChange={e=>setNewFoodName(e.target.value)} placeholder="Например, нут консервированный"/></div></label>
     <div className="formGrid"><label>Категория<SmartSelect value={newFoodCategory} onChange={e=>setNewFoodCategory(e.target.value)}>{['Овощи','Фрукты','Ягоды','Крупы','Мясо','Птица','Рыба','Морепродукты','Яйца','Бобовые','Орехи и семена','Хлеб','Напитки','Соусы','Прочее'].map(x=><option key={x}>{x}</option>)}</SmartSelect></label><label>Единица<SmartSelect value={newFoodUnit} onChange={e=>setNewFoodUnit(e.target.value)}><option value="g">граммы</option><option value="ml">миллилитры</option></SmartSelect></label></div>
     <div className="formGrid">{[['Ккал','newFoodKcal',newFoodKcal,setNewFoodKcal],['Белки, г','p',newFoodP,setNewFoodP],['Жиры, г','f',newFoodF,setNewFoodF],['Углеводы, г','c',newFoodC,setNewFoodC]].map(([label,key,value,setter])=><label key={key}>{label}<div className="inputUnit"><input type="number" min="0" step="0.1" value={value} onChange={e=>setter(e.target.value)}/></div></label>)}</div>
     <button className="primary full" onClick={addCustomFood}><Plus size={16}/> Сохранить продукт</button>
    </Panel>
    <Panel><div className="panelHead"><div><b>Конструктор рецептов</b><small>Собери блюдо из продуктов каталога</small></div><Utensils/></div>
     <label className="field">Название рецепта<div className="inputUnit"><input value={recipeName} onChange={e=>setRecipeName(e.target.value)} placeholder="Например, боул с индейкой"/></div></label>
     <label className="field">Количество порций<div className="inputUnit"><input type="number" min="1" step="1" value={recipeServings} onChange={e=>setRecipeServings(e.target.value)}/></div></label>
     <div className="formGrid"><label>Продукт<SmartSelect value={recipeFoodId} onChange={e=>setRecipeFoodId(e.target.value)}><option value="">Выбрать продукт</option>{data.foods.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</SmartSelect></label><label>Количество, г/мл<div className="inputUnit"><input type="number" min="1" value={recipeAmount} onChange={e=>setRecipeAmount(e.target.value)}/></div></label></div>
     <button className="secondary full" onClick={addRecipeIngredient}><Plus size={15}/> Добавить ингредиент</button>
     {recipeItems.map((it,i)=><div className="entryLine" key={`${it.foodId}-${i}`}><span>{it.name} · {it.amount} {it.unit==='ml'?'мл':'г'}</span><b>{num(it.kcal)} ккал</b><button className="remove" onClick={()=>setRecipeItems(items=>items.filter((_,idx)=>idx!==i))}><X size={14}/></button></div>)}
     {recipeItems.length>0&&<div className="recipeTotals"><b>Итого на весь рецепт</b><strong>{num(recipeTotals.kcal)} ккал</strong><small>На 1 порцию ({Math.max(1,Number(recipeServings)||1)}): {num(recipeTotals.kcal/Math.max(1,Number(recipeServings)||1))} ккал · Б {(recipeTotals.p/Math.max(1,Number(recipeServings)||1)).toFixed(1)} г · Ж {(recipeTotals.f/Math.max(1,Number(recipeServings)||1)).toFixed(1)} г · У {(recipeTotals.c/Math.max(1,Number(recipeServings)||1)).toFixed(1)} г</small></div>}
     <button className="primary full" onClick={saveRecipe}><Check size={16}/> Сохранить рецепт</button>
    </Panel>
    <Panel><div className="panelHead"><div><b>Мои рецепты</b><small>{(data.recipes||[]).length} сохранено</small></div><Utensils/></div>
     {(data.recipes||[]).length===0?<div className="emptyState compact"><p>Здесь появятся твои блюда. Создай первый рецепт выше.</p></div>:(data.recipes||[]).map(r=><div className="savedRecipe" key={r.id}><div><b>{r.name}</b><small>{r.items.length} ингредиентов · Б {Math.round(r.total.p)} · Ж {Math.round(r.total.f)} · У {Math.round(r.total.c)}</small><strong>{num(r.total.kcal)} ккал · {num(r.perServing?.kcal??r.total.kcal/(r.servings||1))} ккал/порция</strong></div><div className="recipeActions"><button className="secondary" onClick={()=>addRecipeToDiary(r)}>В дневник</button><button className="remove" onClick={()=>removeRecipe(r.id)}><Trash2 size={15}/></button></div></div>)}
    </Panel>
   </motion.div>}
   {tab==='stats'&&<motion.div key="stats" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}><p className="eyebrow">АНАЛИТИКА</p><h1>Маленькие шаги,<br/><em>большие перемены.</em></h1><Panel><div className="panelHead"><div><span className="eyebrow">ТЕКУЩИЙ ВЕС</span><h2>{data.profile.weight} <small>кг</small></h2></div><button className="secondary" onClick={addWeight}><Plus size={16}/> Записать</button></div><div className="chartBox"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.weightLog}><defs><linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#79b88c" stopOpacity=".35"/><stop offset="100%" stopColor="#79b88c" stopOpacity="0"/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="var(--line)"/><XAxis dataKey="date" tick={{fill:'var(--muted)',fontSize:10}}/><YAxis domain={['auto','auto']} tick={{fill:'var(--muted)',fontSize:10}}/><Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--line)',borderRadius:12}}/><Area type="monotone" dataKey="weight" stroke="#79b88c" fill="url(#weightFill)" strokeWidth={3}/></AreaChart></ResponsiveContainer></div><div className="statsFoot"><span>Цель: {data.profile.goalWeight} кг</span><span>Осталось: {Math.max(0,data.profile.weight-data.profile.goalWeight).toFixed(1)} кг</span></div></Panel><Panel><div className="panelHead"><div><b>Питание за неделю</b><small>Калорийность по дням</small></div><span className="eyebrow">7 ДНЕЙ</span></div><div className="chartBox"><ResponsiveContainer width="100%" height="100%"><BarChart data={weeklyAnalytics}><CartesianGrid strokeDasharray="3 3" stroke="var(--line)"/><XAxis dataKey="date" tick={{fill:'var(--muted)',fontSize:10}}/><YAxis tick={{fill:'var(--muted)',fontSize:10}}/><Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--line)',borderRadius:12}}/><Bar dataKey="kcal" name="Ккал" fill="#79b88c" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div><div className="statsFoot"><span>Среднее за неделю</span><b>{num(weeklyAvg)} ккал/день</b></div></Panel><Panel><div className="panelHead"><div><b>Месячная аналитика</b><small>Последние 30 дней</small></div><span className="eyebrow">30 ДНЕЙ</span></div><div className="statsNumbers"><div><strong>{num(monthlyAvg)}</strong><small>Среднее ккал/день</small></div><div><strong>{num(monthlyAnalytics.reduce((a,d)=>a+d.p,0)/30)}</strong><small>Белки г/день</small></div><div><strong>{num(monthlyAnalytics.reduce((a,d)=>a+d.f,0)/30)}</strong><small>Жиры г/день</small></div></div></Panel><Panel><b>Питание сегодня</b><div className="statsNumbers"><div><strong>{num(totals.p)} г</strong><small>Белки</small></div><div><strong>{num(totals.f)} г</strong><small>Жиры</small></div><div><strong>{num(totals.c)} г</strong><small>Углеводы</small></div></div></Panel></motion.div>}
   {tab==='more'&&<motion.div key="more" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}><p className="eyebrow">ПЕРСОНАЛЬНЫЕ НАСТРОЙКИ</p><h1>Всё под<br/><em>твоим контролем.</em></h1><Panel><div className="panelHead"><div><b>{t("Язык приложения","App language")}</b><small>{t("Русский — основной · English — дополнительный","Russian primary · English secondary")}</small></div><Settings/></div><div className="languageSwitch"><button className={language==='ru'?'active':''} onClick={()=>setLanguage('ru')}>🇷🇺 Русский</button><button className={language==='en'?'active':''} onClick={()=>setLanguage('en')}>🇬🇧 English</button></div></Panel><Panel><div className="profileHero"><div className="profileAvatar">{(data.profile.name||'А').trim().slice(0,1).toUpperCase()}</div><div><b>{data.profile.name||'Пользователь'}</b><small>Цель: {data.profile.goal==='loss'?'Снижение веса':data.profile.goal==='gain'?'Набор массы':'Поддержание веса'}</small></div><Activity/></div><div className="profileSectionTitle"><b>Параметры пользователя</b><small>Обновляются автоматически</small></div><label className="field">Имя пользователя<div className="inputUnit"><input type="text" maxLength="32" value={data.profile.name||''} onChange={e=>changeProfile('name',e.target.value)} placeholder="Как к тебе обращаться?"/></div></label><div className="formGrid">{[['Возраст','age','лет'],['Рост','height','см'],['Текущий вес','weight','кг'],['Желаемый вес','goalWeight','кг']].map(([label,key,unit])=><label key={key}>{label}<div className="inputUnit"><input type="number" inputMode="decimal" value={data.profile[key]??''} onChange={e=>changeProfile(key,e.target.value)} onBlur={()=>validateProfileField(key)}/><span>{unit}</span></div></label>)}</div><label className="field">Пол<SmartSelect value={data.profile.sex} onChange={e=>changeProfile('sex',e.target.value)}><option value="female">Женский</option><option value="male">Мужской</option></SmartSelect></label><label className="field">Активность<SmartSelect value={data.profile.activity} onChange={e=>changeProfile('activity',Number(e.target.value))}><option value="1.2">Низкая — сидячий образ жизни</option><option value="1.375">Небольшая — 1–3 тренировки</option><option value="1.45">Умеренная — 3–5 тренировок</option><option value="1.725">Высокая — 6–7 тренировок</option></SmartSelect></label><label className="field">Цель<SmartSelect value={data.profile.goal} onChange={e=>changeProfile('goal',e.target.value)}><option value="loss">Снижение веса</option><option value="maintain">Поддержание веса</option><option value="gain">Набор массы</option></SmartSelect></label>{data.profile.goal==='loss'&&<label className="field">Темп снижения веса<SmartSelect value={data.profile.pace||0.5} onChange={e=>changeProfile('pace',Number(e.target.value))}><option value="0.25">Плавный — около 0,25 кг в неделю</option><option value="0.5">Умеренный — около 0,5 кг в неделю</option><option value="0.75">Более быстрый — около 0,75 кг в неделю</option></SmartSelect></label>}{data.profile.goal==='gain'&&<label className="field">Темп набора массы<SmartSelect value={data.profile.pace||0.2} onChange={e=>changeProfile('pace',Number(e.target.value))}><option value="0.1">Плавный — около 0,1 кг в неделю</option><option value="0.2">Умеренный — около 0,2 кг в неделю</option><option value="0.3">Более быстрый — около 0,3 кг в неделю</option></SmartSelect></label>}<div className="targetBox"><span>Персональная норма · обновляется при изменении параметров</span><b>{num(goal.kcal)} ккал</b><div className="targetMacros">Б {goal.protein} г · Ж {goal.fat} г · У {goal.carbs} г</div><small>Формула Миффлина — Сан Жеора · основной обмен: {num(goal.bmr)} ккал · расход с активностью: {num(goal.tdee)} ккал</small></div></Panel><Panel><div className="panelHead medicineHeading"><div><b>Лекарства</b><small>Личный список и расписание</small></div><Pill/></div><label className="field">Название препарата<div className="inputUnit"><input value={medName} onChange={e=>setMedName(e.target.value)} placeholder="Название лекарства"/></div></label><label className="field">Дозировка<div className="inputUnit"><input value={medDose} onChange={e=>setMedDose(e.target.value)} placeholder="Например, 1 таблетка · 500 мг"/></div></label><div className="formGrid"><label>Время<div className="inputUnit"><input type="time" value={medTime} onChange={e=>setMedTime(e.target.value)}/></div></label><label>График<SmartSelect value={medFrequency} onChange={e=>setMedFrequency(e.target.value)}><option>Ежедневно</option><option>По будням</option><option>По выходным</option></SmartSelect></label></div><button className="primary full" onClick={addMedicine}><Plus size={16}/> Добавить лекарство</button>{(data.medicines||[]).length===0?<div className="emptyState compact"><p>Здесь появятся твои препараты и время приёма. Приложение не назначает лекарства и не меняет дозировки.</p></div>:(data.medicines||[]).map(m=><div className="entryLine medicineListItem" key={m.id}><span><b>{m.name}</b><br/>{m.dose} · {m.time} · {m.frequency}</span><button className="remove" onClick={()=>removeMedicine(m.id)}><Trash2 size={15}/></button></div>)}</Panel><Panel><div className="panelHead"><div><b>Уведомления</b><small>Напоминания на этом устройстве</small></div><Clock/></div><p className="muted">Разреши уведомления, чтобы получать напоминания, пока SGFood открыт в браузере.</p><button className="secondary full" onClick={requestNotifications}>Разрешить уведомления</button><label className="toggleRow"><input type="checkbox" checked={!!data.reminders?.medicine} onChange={e=>update({reminders:{...data.reminders,medicine:e.target.checked}})}/> Напоминания о лекарствах</label><label className="toggleRow"><input type="checkbox" checked={!!data.reminders?.meals} onChange={e=>update({reminders:{...data.reminders,meals:e.target.checked}})}/> Напоминание о приёме пищи</label><label className="field">Время напоминания<div className="inputUnit"><input type="time" value={mealReminderTime} onChange={e=>{setMealReminderTime(e.target.value);update({reminders:{...data.reminders,mealTime:e.target.value}})}}/></div></label><label className="toggleRow"><input type="checkbox" checked={!!data.reminders?.water} onChange={e=>update({reminders:{...data.reminders,water:e.target.checked}})}/> Напоминание о воде</label><label className="field">Время напоминания<div className="inputUnit"><input type="time" value={waterReminderTime} onChange={e=>{setWaterReminderTime(e.target.value);update({reminders:{...data.reminders,waterTime:e.target.value}})}}/></div></label><small className="muted">Важно: браузерные напоминания работают, пока приложение активно. iOS может приостанавливать фоновые таймеры; гарантированные фоновые push-уведомления потребуют отдельной серверной настройки.</small></Panel><Panel><b>Данные и резервные копии</b><p className="muted">Данные автоматически сохраняются на этом устройстве.</p><button className="secondary full" onClick={downloadBackup}><Download size={16}/> Экспортировать JSON</button><label className="secondary full fileButton"><Upload size={16}/> Восстановить из JSON<input type="file" accept="application/json" onChange={handleImport}/></label><small className="muted">Последний экспорт: {data.lastBackup?new Date(data.lastBackup).toLocaleString('ru-RU'):'ещё не выполнялся'}</small></Panel><Panel><b>О приложении</b><div className="aboutRow"><span>Версия</span><b>0.5.2 · Beta</b></div><div className="aboutRow"><span>Хранение</span><b>Локально на устройстве</b></div><div className="aboutRow"><span>Интернет</span><b>Не обязателен после загрузки</b></div></Panel></motion.div>}
   </AnimatePresence>
  </main>
  <nav className="bottomNav">{tabs.map(([id,label,en,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>{window.dispatchEvent(new Event('sgfood:close-selects'));setTab(id)}}><Icon size={20}/><span>{t(label,en)}</span></button>)}</nav>
  {showAdd&&<div className="overlay" onClick={()=>setShowAdd(false)}><motion.div className="sheet" initial={{y:50,opacity:0}} animate={{y:0,opacity:1}} onClick={e=>e.stopPropagation()}><div className="sheetHead"><div><span className="eyebrow">ДОБАВИТЬ ПРОДУКТ</span><h2>{meal}</h2></div><button className="iconBtn" onClick={()=>setShowAdd(false)}><X/></button></div>{(data.plannedMeals||[]).filter(x=>x.date===today()&&x.meal===meal).length>0&&<div className="plannedQuickAdd"><b>Целое блюдо из плана</b><small>Добавить готовый приём пищи одной записью</small><small>Калории берутся из плана; БЖУ для этих блюд не заданы.</small>{(data.plannedMeals||[]).filter(x=>x.date===today()&&x.meal===meal).map(x=><button className="foodOption" key={x.id} onClick={()=>addPlannedToDiary(x)}><span><b>{x.name}</b><small>{x.kcal?`${x.kcal} ккал`:'Калорийность не указана'}</small></span><span><Plus/></span></button>)}</div>}<div className="searchBox"><Search size={17}/><input placeholder="Найти продукт..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="foodResults">{filtered.map(f=><button key={f.id} className={`foodOption ${selected?.id===f.id?'chosen':''}`} onClick={()=>setSelected(f)}><img className="foodThumb" src={foodImage(f.name)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.opacity="0"}}/><span><b>{f.name}</b><small>{f.category} · {f.kcal} ккал / 100 {f.unit==='ml'?'мл':'г'}</small></span><span>{selected?.id===f.id?<Check/>:<Plus/>}</span></button>)}</div>{selected&&<div className="amountBox"><div><b>{selected.name}</b><small>На 100 {selected.unit==='ml'?'мл':'г'}: {selected.kcal} ккал · Б {selected.p} · Ж {selected.f} · У {selected.c}</small></div><label>Количество<input type="number" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/><small>{selected.unit==='ml'?'мл':'г'}</small></label><button className="primary full" onClick={addEntry}>Добавить · {num(calcFood(selected,Number(amount)).kcal)} ккал</button></div>}</motion.div></div>}
  {notice&&<div className="toast" onClick={()=>setNotice('')}>{notice}</div>}
 </div>
}
export default App
