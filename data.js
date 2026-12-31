// The words the app offers, and how each meaning points on the Compass.
export const EMOTIONS = ["Disappointed","Relieved","Ashamed","Proud","Hopeful","Anxious","Frustrated","Grateful","Lonely","Overwhelmed","Calm","Excited","Something else"];
export const EFFECTS = ["Motivation","Confidence","Focus","Relationships","Sleep"];
export const LEVELS = ["Not at all","Slightly","Moderately","Significantly","Extremely"];
export const AXES = ["Achievement","Belonging","Identity","Relationships","Control","Security","Purpose","Independence"];
export const MEANINGS = {
  "I felt I wasn't enough": ["Achievement","Identity"],
  "I disappointed someone": ["Relationships","Achievement"],
  "I wasn't chosen": ["Belonging"],
  "I doubted myself": ["Identity"],
  "I lost control": ["Control"],
  "I felt misunderstood": ["Relationships","Belonging"],
  "I lost something important": ["Security"],
  "Something didn't go as expected": ["Control","Security"],
  "It challenged who I think I am": ["Identity"],
  "Someone let me down": ["Relationships"],
  "I did something that mattered": ["Purpose","Achievement"],
  "I felt close to someone": ["Belonging","Relationships"],
  "I made my own choice": ["Independence"],
  "Something else": [],
};
export const HELPED = ["Music","Walking","Exercise","Talking to someone","Family","Reading","Prayer","Sleep","Time","Food","Nothing yet","Something else"];

const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
const r = (id, d, text, emotions, effects, meanings, helped) => ({ id: "ex" + id, at: ago(d), text, emotions, effects, meanings, helped });
export const EXAMPLE = () => ({ name: "", aside: [], entries: [
  r(1,121,"I didn't make the debate team.",["Disappointed","Ashamed"],{Motivation:3,Confidence:4},["I wasn't chosen","I felt I wasn't enough"],["Talking to someone","Time"]),
  r(2,96,"I got my chemistry mock back and it was lower than I'd hoped.",["Disappointed","Frustrated"],{Motivation:4,Confidence:3,Sleep:2},["I felt I wasn't enough"],["Walking"]),
  r(3,71,"My friends made plans without me.",["Lonely","Disappointed"],{Relationships:4,Focus:3},["I wasn't chosen"],["Talking to someone","Music"]),
  r(4,48,"I had a really good conversation with Dad on the drive home.",["Grateful","Calm"],{Relationships:3,Confidence:2},["I felt close to someone"],["Family"]),
  r(5,30,"I presented to the whole year group and it went well.",["Proud","Relieved"],{Confidence:4,Motivation:3},["I did something that mattered","It challenged who I think I am"],["Talking to someone"]),
  r(6,12,"I was rejected from a summer programme.",["Disappointed","Anxious"],{Motivation:4,Confidence:4},["I wasn't chosen"],["Walking","Talking to someone"]),
  r(7,3,"I'm worried about leaving home for university.",["Anxious","Hopeful"],{Sleep:3,Focus:2},["I lost control"],["Walking"]),
]});
