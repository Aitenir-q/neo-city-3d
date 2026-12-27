// The yard between the houses, traced from the master plan (PDF pages 15 and 16) and finished after the project
// renders: driveway, garden, pond, pool, playgrounds and planting. Everything is in master plan pixels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE, surface } from './assets.js?v=a3d909a916';
import { layer } from './plaza.js?v=a3d909a916';
import { along, beside, chunk, closed, ground, pairs, ribbon, rounded, slab, smoothed, toWorld, world } from './shapes.js?v=a3d909a916';
import { granite, slats, random, ripples } from './textures.js?v=a3d909a916';

export const BOUNDARY = [642, 403, 1224, 497, 1186, 780, 1680, 887, 1617, 1299, 598, 1035];
// The driveway runs round the plot just inside its boundary and joins the avenue at both ends of the plaza.
const DRIVE = [
  408, 366, 505, 377, 642, 403, 1224, 497, 1186, 780, 1680, 887, 1617, 1299, 598, 1035, 500, 1022, 386, 1050,
  386, 992, 480, 984, 600, 1007, 886, 1082, 1590, 1264, 1606, 1235, 1616, 1130, 1642, 990, 1648, 924, 1600, 894, 1400, 860,
  1300, 832, 1150, 800, 1160, 705, 1179, 560, 1182, 530, 1172, 511, 1140, 500, 1085, 499, 905, 487, 745, 455, 660, 440, 600, 422, 500, 408, 408, 404,
];
// The shopping street between the offices and the galleries.
const STREET = [736, 452, 906, 486, 896, 700, 880, 960, 872, 1040, 886, 1061, 880, 1079, 690, 1029];

const GARDEN = [
  972, 703, 985, 694, 1012, 692, 1060, 695, 1143, 702, 1155, 713, 1158, 735, 1156, 765, 1150, 796, 1138, 803, 1112, 808,
  1104, 820, 1102, 850, 1113, 867, 1125, 878, 1126, 896, 1108, 906, 1102, 921, 1066, 900, 1035, 893, 1000, 886, 975, 881,
  963, 866, 959, 840, 962, 782, 968, 760, 968, 718,
];
const LAWNS = [
  GARDEN,
  // Round the pond. The inner edges run under the water.
  [1143, 798, 1190, 811, 1250, 822, 1300, 832, 1350, 844, 1367, 855, 1376, 872, 1372, 890, 1353, 903, 1338, 911, 1312, 902, 1302, 885, 1300, 868, 1286, 861, 1250, 850, 1200, 834, 1150, 818],
  [1304, 919, 1318, 916, 1330, 921, 1338, 932, 1341, 946, 1346, 960, 1342, 973, 1325, 977, 1305, 981, 1288, 990, 1276, 992, 1286, 972, 1300, 958, 1300, 940, 1297, 925],
  [1366, 906, 1355, 919, 1350, 934, 1350, 950, 1354, 966, 1359, 954, 1364, 935, 1368, 916],
  // By house 3.
  [1108, 508, 1140, 503, 1172, 514, 1180, 530, 1178, 562, 1165, 568, 1128, 562, 1107, 545],
  [1100, 658, 1112, 652, 1122, 664, 1116, 674, 1098, 672],
  // By house 4 and the gate.
  [926, 902, 955, 899, 968, 908, 966, 925, 963, 947, 943, 942, 936, 964, 922, 960, 931, 935],
  [986, 911, 1016, 918, 1009, 959, 978, 951, 987, 928],
  [1050, 926, 1063, 930, 1060, 952, 1054, 970, 1041, 966],
  [1074, 946, 1089, 962, 1102, 985, 1122, 1003, 1168, 1020, 1175, 1036, 1163, 1088, 1150, 1086, 1156, 1046, 1121, 1041, 1115, 1056, 1077, 1046, 1090, 985, 1066, 976],
  // Round house 6.
  [1246, 1032, 1258, 1022, 1275, 1015, 1300, 1019, 1350, 1035, 1349, 1048, 1267, 1027, 1255, 1074, 1246, 1070],
  [1216, 1058, 1230, 1047, 1236, 1060, 1230, 1076, 1222, 1084, 1208, 1080],
  [1392, 1046, 1415, 1049, 1434, 1062, 1430, 1070, 1412, 1065, 1390, 1060],
  [1414, 1076, 1440, 1079, 1480, 1091, 1503, 1098, 1503, 1122, 1411, 1099],
  // Round house 7.
  [1398, 872, 1408, 862, 1425, 861, 1470, 870, 1524, 884, 1525, 898, 1530, 917, 1460, 899, 1452, 925, 1434, 930, 1421, 914, 1404, 903, 1394, 893],
  [1390, 917, 1401, 921, 1408, 935, 1405, 952, 1396, 964, 1380, 966, 1384, 940],
  [1384, 984, 1402, 979, 1418, 968, 1438, 975, 1431, 1005, 1415, 1001, 1400, 1000],
  [1430, 1016, 1462, 1025, 1457, 1042, 1440, 1036],
  [1534, 886, 1560, 889, 1600, 898, 1614, 907, 1611, 925, 1604, 938, 1540, 921, 1536, 903],
  [1612, 909, 1632, 915, 1643, 926, 1643, 945, 1638, 988, 1604, 981, 1610, 945],
  [1500, 1040, 1520, 1045, 1578, 1060, 1562, 1084, 1510, 1070, 1497, 1060],
  [1584, 1061, 1592, 1066, 1588, 1093, 1574, 1092, 1562, 1086, 1572, 1070],
  [1602, 1067, 1626, 1072, 1621, 1086, 1608, 1093, 1595, 1091],
  // Round the playground of the kindergarten.
  [1552, 1104, 1580, 1112, 1602, 1120, 1612, 1134, 1610, 1165, 1604, 1200, 1600, 1230, 1585, 1243, 1550, 1240, 1522, 1230, 1518, 1218, 1538, 1134, 1535, 1118, 1548, 1122],
];

// Water ends in a curved bank on one side and at the wall of house 5 on the other. The entrances of the house stay dry.
const POND = [
  {
    bank: [
      1127, 866, 1113, 866, 1104, 852, 1101, 835, 1103, 818, 1110, 808, 1122, 805, 1135, 810, 1148, 807, 1160, 815, 1172, 825,
      1185, 826, 1205, 824, 1218, 832, 1232, 842, 1245, 842, 1258, 838, 1270, 841, 1285, 852, 1300, 855, 1312, 849, 1325, 849,
      1335, 858, 1339, 870, 1335, 882, 1322, 892, 1311, 899, 1303, 904, 1287, 902,
    ],
    wall: [1287, 902, 1295, 872, 1145, 834, 1137, 866],
  },
  {
    bank: [
      1284, 914, 1300, 912, 1307, 920, 1308, 935, 1313, 950, 1313, 962, 1305, 970, 1290, 980, 1270, 995, 1250, 1003,
      1238, 1000, 1222, 990, 1206, 984, 1201, 966,
    ],
    wall: [1201, 965, 1266, 982, 1284, 914],
  },
  { bank: [1129, 899, 1115, 905, 1106, 922, 1103, 940, 1110, 957, 1125, 970, 1149, 976, 1152, 953], wall: [1152, 953, 1119, 944, 1129, 899] },
];
const POOL = [
  1145, 567, 1158, 570, 1168, 582, 1171, 595, 1168, 607, 1158, 615, 1157, 628, 1162, 640, 1163, 655, 1155, 665, 1142, 667,
  1130, 660, 1125, 650, 1138, 640, 1141, 628, 1136, 615, 1125, 608, 1122, 595, 1122, 580, 1130, 571,
];
const POOL_DECK = [
  1105, 546, 1123, 548, 1128, 562, 1165, 566, 1177, 580, 1177, 600, 1168, 620, 1172, 640, 1172, 658, 1160, 674, 1140, 677,
  1124, 670, 1112, 654, 1097, 651, 1099, 600,
];

// Paths: [width in metres, line].
const PATHS = [
  [1.4, [1017, 690, 1015, 706, 1001, 718, 996, 731, 996, 754]],
  [2, [955, 776, 990, 777]],
  [1.4, [1098, 698, 1098, 722]],
  [1.4, [1108, 734, 1122, 738, 1129, 752, 1126, 768, 1112, 779, 1102, 790, 1098, 806]],
  [1.4, [1128, 761, 1160, 763]],
  [1.4, [1050, 838, 1062, 830, 1082, 824]],
  [1.4, [1083, 848, 1082, 862, 1090, 876, 1104, 883, 1136, 885]],
  [1.7, [1006, 890, 1008, 877, 1018, 867, 1034, 863, 1050, 867, 1060, 878, 1064, 904]],
  [1.7, [1292, 906, 1306, 907, 1322, 912, 1341, 921]],
  [1.8, [1375, 897, 1356, 907, 1345, 922, 1342, 940, 1349, 972]],
  [1.8, [1528, 880, 1529, 899, 1535, 922]],
  [1.4, [1598, 1060, 1591, 1096]],
];
const RUBBER = [
  1052, 716, 1068, 722, 1084, 729, 1087, 741, 1076, 748, 1070, 765, 1061, 772, 1060, 787, 1051, 798, 1053, 812, 1050, 838,
  1028, 838, 1026, 820, 1016, 812, 1016, 797, 1030, 790, 1034, 762, 1046, 752, 1047, 735,
];
const KIDS = [
  1513, 1101, 1550, 1108, 1554, 1122, 1568, 1130, 1590, 1131, 1602, 1142, 1605, 1155, 1599, 1168, 1596, 1180, 1599, 1200,
  1596, 1217, 1587, 1227, 1565, 1228, 1545, 1225, 1534, 1212, 1535, 1195, 1542, 1180, 1540, 1165, 1546, 1148, 1549, 1130, 1536, 1119, 1511, 1120,
];
const KIDS_WAVE = [
  1552, 1152, 1560, 1142, 1575, 1148, 1590, 1143, 1597, 1153, 1590, 1168, 1587, 1184, 1592, 1205, 1584, 1221, 1572, 1218,
  1574, 1198, 1566, 1184, 1552, 1172,
];
const SPORT = [1603, 988, 1639, 996, 1621, 1063, 1582, 1054];
// Coloured rounds of the play areas: [u, v, radius, colour].
const ROUNDS = [
  [1015, 777, 18, 0xf0a955], [1061, 749, 16, 0xf0a955], [1061, 749, 4.5, 0xf2eee4], [1043, 806, 10, 0xf0a955],
  [1061, 725, 9, 0x7fb0ea], [1049, 776, 11, 0x7fb0ea], [1038, 828, 13, 0x7fb0ea], [1098, 733, 13, 0xf4f2ec], [1098, 733, 5, 0x9b9a94],
  [1613, 1010, 15, 0xf0a955], [1613, 1010, 13, 0x7fb0ea], [1604, 1041, 15, 0xf0a955], [1604, 1041, 13, 0x7fb0ea],
  [1550, 1208, 12, 0xf0a955], [1550, 1208, 9.5, 0x7fb0ea], [1550, 1208, 7, 0xf6cf5b], [1550, 1208, 4, 0x3f74c4],
  [1571, 1137, 6, 0x9cc4f2], [1571, 1137, 3, 0x3f74c4],
];

// Upper walks of the shopping street, one storey above it, with bridges across.
const WALK = [
  835, 503, 849, 504, 842, 617, 892, 621, 898, 530, 908, 530, 902, 600, 880, 960, 877, 1003, 793, 1000, 808, 788, 735, 783,
  740, 713, 758, 714, 755, 757, 815, 762, 820, 715,
];
const WALK_OPENINGS = [[841, 634, 891, 638, 885, 738, 834, 735], [821, 790, 880, 793, 867, 988, 807, 985]];

const TREES = [
  // The garden.
  [997, 712, 1], [1051, 710, 1], [1020, 745, 1.25], [1040, 739, 0.8], [1066, 795, 1.2], [1003, 838, 1.3], [1015, 860, 1],
  [1118, 757, 0.8], [1118, 794, 0.8], [1134, 795, 0.9], [1068, 848, 0.9], [1097, 868, 0.9], [1080, 893, 1], [1140, 725, 1],
  // Round the pond, one of them on the island.
  [1290, 840, 0.9], [1328, 867, 0.95], [1355, 880, 1], [1325, 930, 1.05], [1325, 965, 0.9],
  // By houses 3, 4 and 6.
  [1124, 527, 1], [1147, 532, 1.3], [1109, 663, 0.9], [925, 515, 0.8], [943, 516, 0.8], [960, 517, 0.8], [1023, 505, 0.8],
  [1042, 507, 0.8], [1060, 509, 0.8], [1097, 1015, 1], [1132, 1032, 0.95], [1152, 1033, 0.7], [945, 915, 0.9], [1000, 925, 0.9],
  [1427, 1086, 0.95], [1493, 1109, 0.95],
  // By house 7.
  [1420, 895, 1.2], [1472, 888, 0.8], [1626, 975, 0.95], [1628, 928, 0.9], [1512, 1056, 1], [1448, 1027, 0.9], [1574, 1077, 1], [1408, 986, 1],
  // Round the playground.
  [1541, 1124, 0.8], [1604, 1160, 1.1], [1567, 1115, 0.8], [1584, 1118, 0.8], [1531, 1226, 0.8], [1545, 1234, 0.8], [1560, 1235, 0.8],
];
const ROW = [[380, 344], [505, 358], [645, 384], [1243, 481], [1206, 764], [1699, 871], [1633, 1319], [594, 1053], [500, 1041], [380, 1066]];
// Trees in blossom or in autumn colours.
const BRIGHT = [
  [1100, 768, 1.1], [1353, 933, 0.85], [1530, 1190, 0.85], [985, 722, 0.65], [1035, 720, 0.7], [1008, 738, 0.55], [1106, 749, 0.6],
  [1090, 758, 0.55], [1070, 766, 0.55], [1086, 795, 0.6], [983, 824, 0.6], [989, 843, 0.65], [981, 758, 0.5], [1056, 860, 0.6], [1019, 850, 0.55],
  [1128, 788, 0.6], [1222, 826, 0.6], [1238, 832, 0.75], [1337, 890, 0.6], [1331, 948, 0.6], [1126, 545, 0.6], [1162, 543, 0.75],
  [1112, 1022, 0.7], [1088, 1036, 0.6], [1163, 1050, 0.55], [951, 930, 0.6], [993, 943, 0.6], [1048, 950, 0.55], [1252, 1040, 0.55],
  [1435, 885, 0.7], [1423, 906, 0.6], [1396, 932, 0.75], [1488, 893, 0.6], [1545, 911, 0.65], [1612, 975, 0.6], [1435, 1094, 0.6],
  [1537, 1142, 0.6], [1572, 1236, 0.6], [1590, 1234, 0.6], [1612, 1080, 0.55],
];
// Dense low planting: [rows, points of the line].
const HEDGES = [
  [3, [974, 712, 973, 762]], [2, [987, 733, 984, 748]], [3, [967, 788, 965, 845, 972, 870, 1000, 880]], [2, [981, 800, 982, 850, 992, 866]],
  [2, [1066, 701, 1090, 702]], [3, [1106, 707, 1142, 709, 1149, 722, 1148, 752]], [2, [1076, 762, 1084, 778, 1092, 784]],
  [2, [1077, 722, 1090, 712]], [2, [1108, 799, 1120, 786, 1147, 783]], [2, [1060, 812, 1072, 806]], [2, [1020, 855, 1030, 850, 1050, 850]],
  [2, [1072, 880, 1078, 905]], [2, [1106, 896, 1112, 890]], [2, [1019, 873, 1036, 869, 1050, 876]],
  [2, [1160, 806, 1200, 817, 1250, 829, 1280, 834]], [2, [1310, 842, 1345, 850, 1362, 860]], [2, [1316, 920, 1334, 940]], [2, [1300, 978, 1336, 970]],
  [3, [1112, 512, 1140, 507, 1168, 517, 1175, 532]], [2, [1174, 540, 1173, 558]],
  [2, [933, 905, 958, 903]], [2, [944, 934, 960, 938]], [2, [984, 949, 1004, 954]], [2, [1046, 962, 1056, 935]], [2, [1076, 955, 1090, 974, 1104, 994]],
  [2, [1112, 1000, 1165, 1021]], [2, [1080, 1040, 1112, 1050]], [2, [1262, 1022, 1300, 1024, 1345, 1039]], [2, [1251, 1036, 1249, 1068]], [2, [1212, 1076, 1228, 1056]],
  [2, [1394, 1050, 1428, 1062]], [2, [1418, 1080, 1500, 1101]], [1, [1416, 1097, 1498, 1118]],
  [3, [1402, 872, 1425, 866, 1470, 876, 1520, 889]], [2, [1465, 896, 1525, 911]], [2, [1541, 892, 1605, 904]], [2, [1545, 917, 1600, 931]], [2, [1386, 935, 1385, 960]],
  [2, [1390, 986, 1426, 974]], [2, [1436, 1022, 1458, 1032]], [2, [1505, 1047, 1572, 1062]], [2, [1638, 925, 1637, 980]], [2, [1614, 920, 1608, 975]],
  [2, [1567, 1086, 1586, 1089]], [2, [1600, 1088, 1620, 1077]],
  [2, [1557, 1109, 1600, 1123, 1607, 1140]], [2, [1605, 1172, 1601, 1222]], [1, [1538, 1150, 1527, 1205]], [2, [1525, 1222, 1540, 1233, 1585, 1238]],
];
// Raised planters: [from, to] along their middle, then the width in metres.
const PLANTERS = [
  [[747, 459], [844, 468], 1.8], [[908, 480], [985, 490], 1.8], [[848, 476], [846, 498], 1.6], [[913, 515], [972, 519], 1.6], [[1013, 504], [1070, 510], 1.6], [[950, 651], [1010, 656], 2.2], [[1048, 659], [1094, 663], 2.2],
  [[944, 706], [931, 892], 1.4], [[866, 1069], [904, 1079], 1.8], [[925, 1084], [966, 1095], 1.8], [[982, 1099], [1018, 1108], 1.8],
  [[1048, 1117], [1088, 1127], 1.8], [[1196, 1155], [1236, 1165], 1.8], [[1302, 1182], [1346, 1194], 1.8], [[1380, 1202], [1422, 1213], 1.8],
  [[1450, 1221], [1492, 1232], 1.8], [[713, 480], [709, 540], 1.6], [[704, 590], [700, 650], 1.6], [[690, 830], [686, 890], 1.6], [[683, 920], [680, 980], 1.6],
];
const RAMPS = [[606, 903, 627, 904, 621, 986, 601, 985], [755, 470, 838, 477, 834, 499, 752, 493], [1122, 1043, 1155, 1048, 1148, 1084, 1118, 1078]];
export const PARASOLS = [
  [858, 520], [852, 566], [849, 592], [871, 655], [842, 704], [840, 722], [862, 838], [861, 856], [829, 884], [827, 906], [856, 940],
];
const LAMPS = [
  [972, 766], [1022, 706], [1104, 712], [1138, 750], [1116, 784], [1070, 822], [1093, 885], [1026, 856], [1327, 924], [1338, 974], [1147, 992],
  [1160, 1012], [1232, 1022], [1120, 690], [1010, 680], [950, 850], [1000, 900], [1085, 925], [1300, 1005], [1410, 1025], [1390, 880], [1541, 903], [1520, 1088],
  [1478, 1062], [1560, 1100], [1530, 1220], [1117, 667], [1174, 556], [868, 545], [856, 690], [845, 850], [838, 965],
];

// The timber way out to the pond, the entrance deck of house 5 and the ring by house 7.
const PIER = [1289, 893, 1299, 897, 1296, 916, 1283, 913], DECK = [1152, 953, 1201, 965, 1197, 998, 1146, 986];
const CIRCLE = [1389, 909, 1404, 912, 1415, 922, 1419, 938, 1414, 955, 1402, 968, 1380, 974];

// For the visitor on foot (outing.js): where the ground is paved, where grass grows and where it cannot be walked on.
export const GROUNDS = {
  paved: [BOUNDARY, DRIVE, STREET], lawns: LAWNS.map((flat) => smoothed(flat)),
  paths: [...PATHS.map(([width, flat]) => [width, chunk(smoothed(flat, false))]), [2.6, chunk(smoothed(CIRCLE, false))]],
  floors: [smoothed(POOL_DECK), smoothed(RUBBER), smoothed(KIDS), SPORT, PIER, DECK],
  closed: [...POND.map(({ bank, wall }) => [...smoothed(bank, false), ...wall]), smoothed(POOL), ...RAMPS],
  planters: PLANTERS, rounds: ROUNDS,
};

export function createYard({ assets, grass, stone }) {
  const group = new THREE.Group();
  const rnd = random(377);
  const paint = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...options });
  const granular = granite();
  const drive = layer(paint(0x8f9294, { map: granular }), 2);
  const slabs = layer(paint(0xffffff, { map: granular }), 3);
  const planks = layer(surface(assets, 'wood_floor', 2.4), 4);
  // The photograph is of a dark indoor floor.
  planks.color.setRGB(2.3, 1.8, 1.35);
  const turf = layer(grass, 4);
  const pale = paint(0xe9e4d8);

  // A strip of lawn outside the boundary, for the row of trees; dull enough to pass into the meadow.
  const verge = layer(grass, 1);
  verge.color.set(0x9fb194);
  group.add(ribbon(world(ROW), 11, verge, 0.12));
  group.add(ground(rounded(DRIVE, 13), drive, 0.27));
  group.add(ground(STREET, layer(paint(0xf3efe8, { map: granular }), 3), 0.28));
  // The running track follows the boundary round the houses.
  const fence = [[1000, 461], [1224, 497], [1186, 780], [1680, 887], [1617, 1299]];
  const loop = [[660, 406], [1224, 497], [1186, 780], [1680, 887], [1617, 1299], [620, 1041]];
  group.add(ribbon(world(chunk(rounded(beside(loop, 11).flat(), 9)).slice(6, -6)), 1.7, layer(paint(0xa65646), 5), 0.3));

  // Their kerbs lie just under the grass, so that they show only outside it and not where it meets another lawn or water.
  for (const flat of LAWNS) {
    const edge = smoothed(flat);
    group.add(ground(edge, turf, 0.32), ribbon(world(closed(edge)), 0.44, stone, 0.2, 0.115));
  }
  for (const [width, flat] of PATHS) {
    const line = world(chunk(smoothed(flat, false)));
    group.add(ribbon(line, width + 0.3, layer(pale, 5), 0.35), ribbon(line, width, layer(slabs, 6), 0.37));
  }

  const waves = ripples();
  // The glare of the sun on water and glass roofs is held back: surfaces this large would flash white as the view turns.
  const calm = {
    onBeforeCompile: (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( 0.06 ) );
        reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, vec3( 0.5 ) );`);
    },
  };
  // Not metallic, so that from above it shows its own colour and mirrors only at a low angle.
  const water = (color, height, n) => Object.assign(
    layer(paint(color, { roughness: 0.1, normalMap: waves, normalScale: new THREE.Vector2(height, height) }), n), calm,
  );
  const lake = water(0x2f7f8c, 0.12, 6), basin = water(0x35b4d6, 0.16, 7);
  for (const { bank, wall } of POND) {
    const shore = smoothed(bank, false);
    group.add(ground([...shore, ...wall], lake, 0.36));
    group.add(ribbon(world(chunk(shore)), 0.45, stone, 0.2, 0.3), ribbon(world(chunk(wall)), 0.7, stone, 0.2, 0.42));
  }
  group.add(ground(smoothed(POOL_DECK), planks, 0.34));
  const ring = (u, v, r) => Array.from({ length: 48 }, (_, i) => [u + Math.cos((i / 24) * Math.PI) * r, v + Math.sin((i / 24) * Math.PI) * r]).flat();
  for (const outline of [smoothed(POOL), ring(1119, 628, 15)]) {
    group.add(ground(outline, basin, 0.42), ribbon(world(closed(outline)), 0.5, pale, 0.2, 0.32));
  }
  // The leaves laid in mosaic on the floor of the pool.
  const mosaic = layer(paint(0x1d8f86, { roughness: 0.2 }), 8);
  for (const [u, v, a, b, turn] of [[1138, 588, 9, 6, 0.5], [1151, 600, 8, 5, -0.6], [1146, 648, 9, 6, 0.3]]) {
    const leaf = chunk(ring(0, 0, 1)).flatMap(([x, y]) => [u + x * a * Math.cos(turn) - y * b * Math.sin(turn), v + x * a * Math.sin(turn) + y * b * Math.cos(turn)]);
    group.add(ground(leaf, mosaic, 0.44));
  }

  // Timber: the way out to the pond, the ring by house 7 and the entrance deck of house 5.
  group.add(slab(PIER, 0.5, planks, planks));
  group.add(ribbon(world(chunk(smoothed(CIRCLE, false))), 2.6, planks, 0.4));
  group.add(ribbon(world([[1417, 948], [1446, 956]]), 3, planks, 0.42));
  group.add(ground(DECK, planks, 0.36));

  const soft = (color, n) => layer(paint(color, { roughness: 0.95 }), n);
  group.add(ground([986, 752, 1006, 752, 1004, 803, 984, 802], layer(pale, 7), 0.39));
  group.add(ground(smoothed(RUBBER), soft(0x3565ab, 7), 0.38), ground(smoothed(KIDS), soft(0x3565ab, 7), 0.38));
  group.add(ground(smoothed(KIDS_WAVE), soft(0x7fb0ea, 8), 0.4), ground(SPORT, soft(0x3565ab, 7), 0.38));
  for (const flat of [RUBBER, KIDS]) group.add(ribbon(world(closed(smoothed(flat))), 0.4, pale, 0.2, 0.175));
  group.add(ribbon(world(closed(SPORT)), 0.25, layer(pale, 8), 0.4));
  // A round goes on top of the earlier ones it touches.
  const steps = [];
  ROUNDS.forEach(([u, v, r, color], i) => {
    steps[i] = 1 + Math.max(-1, ...steps.filter((_, k) => Math.hypot(u - ROUNDS[k][0], v - ROUNDS[k][1]) < r + ROUNDS[k][2]));
    group.add(ground(ring(u, v, r), soft(color, 9 + steps[i]), 0.415 + steps[i] * 0.015));
  });
  group.add(ground(ring(1282, 953, 11), layer(slabs, 8), 0.5), ribbon(world(closed(ring(1282, 953, 11))), 0.3, stone, 0.2, 0.34));
  // The island in the pond and the flower mound of the playground.
  for (const [u, v, r] of [[1328, 867, 9], [1554, 1180, 7]]) {
    group.add(ground(ring(u, v, r), layer(grass, 13), 0.5), ribbon(world(closed(ring(u, v, r))), 0.4, stone, 0.2, 0.36));
  }

  const shrubs = [], flowers = [];
  for (const [rows, flat] of HEDGES) {
    const line = chunk(smoothed(flat, false));
    for (let row = 0; row < rows; row++) {
      for (const [u, v] of along(beside(line, (row - (rows - 1) / 2) * 4), 4.4, row * 2)) {
        shrubs.push([u + (rnd() - 0.5) * 1.6, v + (rnd() - 0.5) * 1.6, 0.85 + rnd() * 0.5]);
      }
    }
  }
  for (const [from, to, width] of PLANTERS) {
    const [a, b] = world([from, to]);
    group.add(ribbon([a, b], width + 0.5, stone, 0.2, 0.42), ribbon([a, b], width, turf, 0.66));
    for (const [u, v] of along([from, to], 4.2, 2)) shrubs.push([u, v, 0.8 + rnd() * 0.35, 0.4]);
  }
  const petals = [0xff6f8d, 0xffc531, 0xf7f3ea, 0xb86bd6, 0xff8a3d];
  // [u, v, radius, height of the ground above the lawns].
  for (const [u, v, r, lift] of [[1554, 1180, 6, 0.18], [983, 785, 4], [983, 768, 4], [1020, 728, 5], [1140, 740, 5], [1340, 865, 5], [1452, 885, 6], [1628, 950, 6], [1105, 1030, 5], [1172, 1030, 4]]) {
    for (let k = 0; k < r * r * 3; k++) {
      const turn = rnd() * 7, reach = Math.sqrt(rnd()) * r;
      flowers.push([u + Math.cos(turn) * reach, v + Math.sin(turn) * reach, petals[(Math.floor(u) + Math.floor(rnd() * 3)) % petals.length], lift]);
    }
  }

  // The upper walks: a deck with a metal edge and a glass parapet, on slim posts.
  const deck = slab(WALK, 0.45, paint(0xc9a875, { roughness: 0.5, metalness: 0.3 }), slabs, WALK_OPENINGS);
  deck.position.y = 4.75;
  group.add(deck);
  const pane = paint(0xcfe4ee, { transparent: true, opacity: 0.3, roughness: 0.1 }), rail = paint(0x5a5148, { metalness: 0.6, roughness: 0.4 });
  for (const flat of [WALK, ...WALK_OPENINGS]) {
    group.add(ribbon(world(closed(flat)), 0.06, pane, 5.2, 1.05), ribbon(world(closed(flat)), 0.09, rail, 6.25, 0.06));
  }

  // Equipment, furniture and lamps, as merged meshes of one material each.
  function furnish() {
    const parts = new THREE.Group();
    const red = paint(0xd6533c, { roughness: 0.5 }), yellow = paint(0xf3b833, { roughness: 0.5 }), blue = paint(0x3d7fc4, { roughness: 0.5 });
    const timber = paint(0x9a6b42), dark = paint(0x4a3a2e), white = paint(0xf5f2ea), rock = paint(0x8d8a84);
    const cream = paint(0xe9dfcc, { side: THREE.DoubleSide }), terracotta = paint(0xb3745a, { side: THREE.DoubleSide }), boards = paint(0xffffff, { map: slats() });
    const lily = layer(paint(0x4f8a3c), 8);
    const steel = paint(0x42484e, { metalness: 0.7, roughness: 0.35 });
    const glow = paint(0xfff1cf, { emissive: 0xffdc96, emissiveIntensity: 1.3 });
    const glass = paint(0x6f909c, { metalness: 0.7, roughness: 0.1, ...calm });
    const cascade = paint(0xa9d3dd, { metalness: 0.3, roughness: 0.15, normalMap: waves, ...calm });
    const batches = new Map(), bulbs = [], obstacles = [];
    // `turn` is the direction of the piece's length on the plan.
    const add = (material, geometry, u, v, y, turn = 0) => {
      const [x, z] = toWorld(u, v);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      // What a visitor on foot would walk into, as corners on the ground.
      if (y + min.y < 1.8 && y + max.y > 0.55) {
        obstacles.push([[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]]
          .flatMap(([a, b]) => [x + a * Math.cos(turn) - b * Math.sin(turn), z + a * Math.sin(turn) + b * Math.cos(turn)]));
      }
      const piece = geometry.rotateY(-turn).translate(x, y, z);
      (batches.get(material) ?? batches.set(material, []).get(material)).push(piece.index ? piece.toNonIndexed() : piece);
    };
    const block = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const post = (r, h, x = 0, z = 0) => new THREE.CylinderGeometry(r, r, h, 10).translate(x, h / 2, z);

    // A play tower with a slide.
    for (const [u, v, turn] of [[1012, 774, 0.5], [1582, 1204, 2.2]]) {
      for (const x of [-1, 1]) for (const z of [-1, 1]) add(blue, post(0.09, 3.1, x, z), u, v, 0.3, turn);
      add(yellow, block(2.3, 0.2, 2.3, 0, 1.6), u, v, 0.3, turn);
      add(yellow, block(2.3, 0.5, 0.08, 0, 2, 1.1), u, v, 0.3, turn);
      add(yellow, block(2.3, 0.5, 0.08, 0, 2, -1.1), u, v, 0.3, turn);
      add(red, new THREE.ConeGeometry(1.95, 1.3, 4).rotateY(Math.PI / 4).translate(0, 3.7, 0), u, v, 0.3, turn);
      add(red, new THREE.BoxGeometry(3.6, 0.12, 0.8).rotateZ(-0.48).translate(2.6, 0.85, 0), u, v, 0.3, turn);
    }
    // Swings.
    for (const [u, v, turn] of [[1038, 828, 0.3], [1558, 1150, 1.4]]) {
      add(red, block(3.8, 0.12, 0.12, 0, 2.5), u, v, 0.3, turn);
      for (const x of [-1.9, 1.9]) for (const z of [-0.6, 0.6]) add(red, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8).rotateX(z > 0 ? -0.23 : 0.23).translate(x, 1.25, z / 2), u, v, 0.3, turn);
      for (const x of [-0.8, 0.8]) {
        add(yellow, block(0.6, 0.08, 0.35, x, 0.55), u, v, 0.3, turn);
        for (const side of [-0.28, 0.28]) add(steel, block(0.03, 1.9, 0.03, x + side, 1.5), u, v, 0.3, turn);
      }
    }
    // The saucer on legs from the render of the kindergarten yard.
    const [su, sv] = [1583, 1151];
    for (let i = 0; i < 3; i++) add(white, new THREE.CylinderGeometry(0.16, 0.2, 3.1, 10).rotateZ(0.22).translate(1.1, 1.5, 0).rotateY(i * 2.094), su, sv, 0.3);
    add(white, new THREE.CylinderGeometry(2.7, 1.5, 0.7, 32).translate(0, 3.2, 0), su, sv, 0.3);
    add(yellow, new THREE.TorusGeometry(2.5, 0.06, 6, 40).rotateX(Math.PI / 2).translate(0, 4.4, 0), su, sv, 0.3);
    for (let i = 0; i < 20; i++) add(yellow, block(0.06, 0.9, 0.06, 2.5, 3.95).rotateY(i * 0.314), su, sv, 0.3);
    add(yellow, post(0.12, 2.2).translate(0, 3.5, 0), su, sv, 0.3);
    add(yellow, new THREE.SphereGeometry(2.1, 28, 8, 0, Math.PI * 2, 0, 1).scale(1, 0.45, 1).translate(0, 4.95, 0), su, sv, 0.3);
    // Bars and hoops of the sports ground.
    for (const [u, v] of [[1613, 1010], [1604, 1041]]) {
      for (const x of [-1.5, 0, 1.5]) add(steel, post(0.05, 2.4, x), u, v, 0.4, 0.24);
      add(yellow, block(3.1, 0.07, 0.07, 0, 2.4), u, v, 0.4, 0.24);
      add(yellow, block(1.5, 0.07, 0.07, 0.75, 1.5), u, v, 0.4, 0.24);
    }

    // The timber pavilion at the pond: slatted ends and a roof open in the middle.
    const [pu, pv, pt] = [1092, 829, 1.74];
    add(pale, block(11.2, 0.14, 5.4, 0, 0.42), pu, pv, 0, pt);
    for (const x of [-5.4, -2.7, 2.7, 5.4]) for (const z of [-2.5, 2.5]) add(timber, block(0.24, 3.3, 0.24, x, 1.9, z), pu, pv, 0, pt);
    for (const z of [-2.45, 2.45]) add(timber, block(11.8, 0.4, 0.7, 0, 3.6, z), pu, pv, 0, pt);
    for (const x of [-4.4, 4.4]) add(timber, block(3, 0.4, 5.5, x, 3.6), pu, pv, 0, pt);
    for (let i = 0; i < 9; i++) add(timber, block(0.12, 0.22, 4.4, -2.6 + i * 0.65, 3.65), pu, pv, 0, pt);
    for (const x of [-5.4, 5.4]) for (let i = 0; i < 16; i++) add(timber, block(0.06, 3.1, 0.12, x, 1.9, -2.3 + i * 0.307), pu, pv, 0, pt);
    add(white, block(5, 0.42, 0.8, 0, 0.7, -1.6), pu, pv, 0, pt);
    add(timber, block(1.4, 0.35, 0.8, 0, 0.66, 0.2), pu, pv, 0, pt);

    // Sunbeds and parasols by the pool.
    for (let i = 0; i < 6; i++) {
      const [u, v] = [1110 - i * 0.4, 554 + i * 8.6];
      add(white, block(1.9, 0.14, 0.7, 0, 0.62), u, v, 0, 0.07);
      add(white, new THREE.BoxGeometry(0.7, 0.1, 0.7).rotateZ(-0.6).translate(-1.05, 0.85, 0), u, v, 0, 0.07);
      add(dark, block(1.7, 0.26, 0.5, 0, 0.45), u, v, 0, 0.07);
    }
    // Cloth on ribs, with a hem hanging from its edge.
    const parasol = (material, u, v, r) => {
      add(steel, post(0.03, 2.95), u, v, 0.3);
      add(steel, new THREE.CylinderGeometry(0.3, 0.34, 0.07, 20).translate(0, 0.04, 0), u, v, 0.3);
      add(material, new THREE.ConeGeometry(r, 0.5, 8, 1, true).translate(0, 2.75, 0), u, v, 0.3);
      add(material, new THREE.CylinderGeometry(r, r, 0.16, 8, 1, true).translate(0, 2.42, 0), u, v, 0.3);
      for (let i = 0; i < 8; i++) add(steel, block(r * 1.03, 0.02, 0.02, r * 0.51).rotateZ(-0.26).translate(0, 2.96, 0).rotateY((i * Math.PI) / 4 + Math.PI / 2), u, v, 0.3);
    };
    // Faces the table at a distance `far` in the direction `turn`.
    const chair = (u, v, turn, far) => {
      const parts = [block(0.42, 0.035, 0.42, 0, 0.45), block(0.03, 0.09, 0.4, 0.2, 0.8), block(0.03, 0.05, 0.4, 0.2, 0.66)];
      for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) parts.push(block(0.028, x > 0 ? 0.86 : 0.45, 0.028, x, x > 0 ? 0.43 : 0.225, z));
      parts.forEach((part, i) => add(i < 3 ? timber : steel, part.translate(far, 0, 0).rotateY(turn), u, v, 0.3));
    };
    for (const v of [558, 575, 592]) parasol(cream, 1106, v, 1.7);
    PARASOLS.forEach(([u, v], n) => {
      parasol(n % 3 === 1 ? terracotta : cream, u, v, 1.9);
      add(timber, new THREE.CylinderGeometry(0.48, 0.48, 0.035, 28).translate(0, 0.74, 0), u, v, 0.3);
      for (let i = 0; i < 4; i++) chair(u, v, i * 1.571 + 0.5, 0.78);
    });

    for (const [u, v, turn] of [[990, 763, 1.6], [989, 791, 1.6], [1118, 742, 1], [1080, 870, 0.9], [1138, 762, 0], [1300, 1000, 0.25], [1444, 966, 0.25], [1604, 1175, 1.7], [1530, 1229, 0.3], [1140, 984, 0.25], [1176, 1012, 0.25]]) {
      for (let i = 0; i < 4; i++) add(timber, block(1.9, 0.04, 0.115, 0, 0.45, -0.21 + i * 0.14), u, v, 0.35, turn);
      for (const x of [-0.75, 0.75]) { add(steel, block(0.05, 0.43, 0.05, x, 0.21, -0.2), u, v, 0.35, turn); add(steel, block(0.05, 0.43, 0.05, x, 0.21, 0.2), u, v, 0.35, turn); add(steel, block(0.05, 0.05, 0.45, x, 0.4), u, v, 0.35, turn); }
    }
    add(timber, new THREE.TorusGeometry(1.9, 0.24, 6, 40).rotateX(Math.PI / 2).translate(0, 0.45, 0), 1098, 733, 0.35);
    // Boulders on the banks.
    for (const [u, v, r] of [[1104, 846, 0.9], [1108, 856, 0.6], [1105, 816, 0.7], [1168, 822, 0.8], [1176, 827, 0.5], [1226, 838, 0.7], [1292, 855, 0.6], [1337, 866, 0.7], [1310, 942, 0.7], [1314, 954, 0.9], [1262, 999, 0.6], [1105, 936, 0.8], [1112, 960, 0.6]]) {
      const boulder = new THREE.IcosahedronGeometry(r, 4), p = boulder.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r];
        const k = 1 + 0.16 * Math.sin(x * 3.1 + u) * Math.sin(y * 3.7 + v) + 0.08 * Math.sin(z * 7 + x * 5 + u);
        p.setXYZ(i, p.getX(i) * k * 1.3, p.getY(i) * k * 0.6, p.getZ(i) * k);
      }
      add(rock, boulder, u, v, 0.4, u + v);
    }

    // Water lilies, away from the banks.
    for (const [u, v] of [[1118, 838], [1150, 818], [1212, 836], [1318, 880], [1322, 852], [1298, 942], [1290, 968], [1242, 990], [1116, 935]]) {
      for (let k = 0; k < 7; k++) add(lily, new THREE.CircleGeometry(0.2 + rnd() * 0.22, 14, 0.3, 5.7).rotateX(-Math.PI / 2), u + (rnd() - 0.5) * 9, v + (rnd() - 0.5) * 7, 0.385 + k * 0.002, rnd() * 6);
    }

    // Glazed roofs over the ramps of the car park, and the walls of water on both sides of the gate.
    for (const flat of RAMPS) {
      parts.add(slab(flat, 3, glass, glass), ribbon(world(closed(flat)), 0.18, steel, 2.95, 0.16), ribbon(world(closed(flat)), 0.18, steel, 0.2, 0.3));
    }
    for (const flat of [[1165, 1065, 1171, 1066, 1164, 1093, 1158, 1092], [1205, 1071, 1210, 1072, 1203, 1101, 1198, 1100]]) parts.add(slab(flat, 5.2, cascade, stone));
    // The escalator from the plaza to the upper walk.
    for (const u of [779, 787]) {
      add(steel, new THREE.BoxGeometry(10.8, 0.5, 1.1).rotateZ(0.46).translate(0, 2.55, 0), u, 738, 0.2, 1.6);
      for (const z of [-0.6, 0.6]) add(glass, new THREE.BoxGeometry(10.8, 0.7, 0.05).rotateZ(0.46).translate(0, 3.15, z), u, 738, 0.2, 1.6);
    }
    for (const flat of WALK_OPENINGS) for (const [u, v] of along(closed(flat), 34, 6)) add(steel, post(0.14, 4.6), u, v, 0.2);

    // The fence along the sides that face the neighbours; the shops open straight onto the street.
    for (const [u, v, turn] of along(fence, 10.7, 5)) {
      add(boards, block(2.36, 1.7, 0.08, 0, 1.05), u, v, 0.1, turn);
      add(steel, block(0.14, 2, 0.14, 1.25, 1), u, v, 0.1, turn);
    }

    const lamp = (u, v, height) => {
      const [x, z] = toWorld(u, v);
      add(steel, new THREE.CylinderGeometry(0.045, 0.06, height, 10), u, v, height / 2 + 0.2);
      add(steel, new THREE.CylinderGeometry(0.09, 0.11, 0.5, 12), u, v, 0.45);
      add(steel, new THREE.CylinderGeometry(0.12, 0.05, 0.1, 12), u, v, height + 0.18);
      add(glow, new THREE.SphereGeometry(0.19, 18, 12), u, v, height + 0.35);
      bulbs.push([x, height + 0.35, z]);
    };
    for (const [u, v] of along(beside(loop, 3.5), 75, 40)) lamp(u, v, 4.6);
    for (const [u, v] of LAMPS) lamp(u, v, 3.6);

    for (const [material, list] of batches) {
      for (const geometry of list) for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = true;
      parts.add(mesh);
    }
    return { group: parts, bulbs, obstacles, glow };
  }

  // One row of trees stands right outside the boundary, and along both approaches from the avenue.
  // The view into the gate stays open.
  const row = along(ROW, LITE ? 30 : 21, 8).filter(([u, v]) => Math.hypot(u - 1178, v - 1202) > 48).map(([u, v]) => [u + (rnd() - 0.5) * 5, v + (rnd() - 0.5) * 5, 1.05]);
  const fixtures = furnish();
  return {
    group, fixtures: fixtures.group, bulbs: fixtures.bulbs, obstacles: fixtures.obstacles, glow: fixtures.glow, water: [lake, basin],
    trees: TREES, bright: BRIGHT, row, shrubs, flowers, plot: pairs(beside(ROW, -28).flat()).flat(),
  };
}
