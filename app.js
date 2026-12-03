import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore, collection, addDoc, getDocs, doc, updateDoc,
  query, where, orderBy, serverTimestamp, deleteDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  getAuth, GoogleAuthProvider, signInWithPopup,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import emailjs from "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/+esm";

/* CONFIGURATION */

const firebaseConfig = {
  apiKey: "AIzaSyCBpBr4GF24awpeBCHsO3r8kwo_tWHI07A",
  authDomain: "pol-buy.firebaseapp.com",
  projectId: "pol-buy",
  storageBucket: "pol-buy.firebasestorage.app",
  messagingSenderId: "751839715611",
  appId: "1:751839715611:web:0a704117974f2e9c31f3be",
  measurementId: "G-7795QRHNRP"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

const ADMIN_EMAIL = "pol.buy.off@gmail.com";
const PAYPAL_BASE = "https://paypal.me/BUYPOL";

/* EMAILJS */

const EMAIL_SERVICE_ID = "service_u1tqxtl";
const EMAIL_PUBLIC_KEY = "sA0AhDl6nmEVFqpKr";

const TEMPLATE_PRODUCT_REQUEST = "template_8eqf2pr";
const TEMPLATE_TRACKING = "template_vr7m9e7";

emailjs.init({ publicKey: EMAIL_PUBLIC_KEY });

/* LIVRAISON */

const SHIPPING_PRICE = 3.99;
const FREE_SHIPPING_FROM = 24.99;

/* VARIABLES GLOBALES */

let currentUser = null;
let cart = JSON.parse(localStorage.getItem("polbuy-cart") || "[]");
let activeProduct = null;
let activeImageIndex = 0;
let adminOrdersCache = new Map();

/* OUTILS */

const $ = id => document.getElementById(id);

const money = n =>
  Number(n).toFixed(2).replace(".", ",") + " €";

const isAdmin = () =>
  currentUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* ENVOI EMAILJS */

async function sendEmail(templateId, params) {
  try {
    const result = await emailjs.send(
      EMAIL_SERVICE_ID,
      templateId,
      params
    );

    console.log("EmailJS envoyé :", result);
    return true;

  } catch (error) {
    console.error("Erreur EmailJS :", error);

    alert(
      "Erreur EmailJS : " +
      (error?.text || error?.message || "Erreur inconnue")
    );

    return false;
  }
}


/* CATALOGUE */

const products = [
  // ==================== NIKE ====================
  {
    id: "nike-aroswft",
    brand: "Nike",
    name: "AROSWFT — Pantalon de survêtement",
    price: 6.45,
    color: "Noir",
    images: [
      "https://img01.ztat.net/article/spp-media-p1/69d82f5926a146be8b4be90ba840fe2e/09884b8ce44240ec9908a752214e2f36.jpg?imwidth=1800"
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "nike-trail",
    brand: "Nike",
    name: "Pantalon de running Nike Trail",
    price: 7.35,
    color: "Noir",
    images: [
      "https://media.intersport.fr/is/image/intersportfr/DX0855_0SX_FA?$product_grey$&layer=comp&fit=constrain,0&$produit_xl$&fmt=webp"
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "nike-division",
    brand: "Nike",
    name: "Running Nike Division",
    price: 9.56,
    color: "Noir",
    images: [
      "https://tonrunning.com/cdn/shop/files/040CD79B-0962-4F80-A38A-823E1ADFDAEE_2048x2048.png?v=1789689593"
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "nike-phenom",
    brand: "Nike",
    name: "Pantalon Nike Phenom Elite Tokyo",
    price: 5.35,
    color: "Noir",
    images: [
      "https://i1.t4s.cz/products/dh1483-010/nike-phenom-elite-tokyo-men-s-knit-running-pants-381819-dh1483-011-960.webp",
      "https://i1.t4s.cz/products/dh1483-010/nike-phenom-elite-tokyo-men-s-knit-running-pants-381819-dh1483-011-960.webp"
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "nike-phenom-elite",
    brand: "Nike",
    name: "Nike Phenom Elite",
    price: 4.76,
    color: "Noir",
    images: [
      "https://streetmouv.com/cdn/shop/files/phenom.jpg?v=1787811326&width=550"
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== VESTE BRESIL ====================
  {
    id: "veste-bresil",
    brand: "Nike",
    name: "Veste Brésil",
    variants: [
      {
        color: "Noir",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/WhatsApp_Image_2026-08-29_at_21.54.05.jpg?v=1788034462"
        ]
      },
      {
        color: "Rose",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/IMG-5587.jpg?v=1789297833"
        ]
      },
      {
        color: "Beige",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/Veste_Br_sil_Beige.jpg?v=1788034586"
        ]
      },
      {
        color: "Vert",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/5D7DC9F8-EAEE-41ED-B5F2-ACF023339549.jpg?v=1788030700"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== NIKE TECH FLEECE - HAUT ====================
  {
    id: "nike-tech-haut",
    brand: "Nike",
    name: "Haut Nike Tech Fleece",
    variants: [
      {
        color: "Gris",
        price: 4.59,
        images: [
          "https://asset.snipes.com/images/f_auto,q_80,d_fallback-sni.png/b_rgb:f8f8f8,c_pad,w_680,h_680/if_md:!is_ai_generated!_eq_!true!/l_ai_icon/fl_layer_apply,g_south_east,w_24,x_24,y_24/if_end/dpr_1.0/02375329_1/nike-tech-fleece-windrunner-gris-47019-1"
        ]
      },
      {
        color: "Orange",
        price: 4.59,
        images: [
          "https://m.media-amazon.com/images/I/61-TMVFar3L._AC_SX466_.jpg",
          "https://m.media-amazon.com/images/I/61MqS39aVsL._AC_SX466_.jpg"
        ]
      },
      {
        color: "Bleu PSG",
        price: 4.59,
        images: [
          "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/e85a6559-8860-4ecd-b36b-2feb2867a0a5/PSG+M+NK+TCH+FLC+FZ+WR+HOODIE.png",
          "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/e0049d68-4f6e-4a6e-b91e-dae994433f78/PSG+M+NK+TCH+FLC+FZ+WR+HOODIE.png"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== NIKE RUNNING DIVISION - HAUT ZIP ====================
  {
    id: "nike-zip",
    brand: "Nike",
    name: "Haut zip Nike Running Division",
    variants: [
      {
        color: "Noir",
        price: 4.00,
        images: [
          "https://tonrunning.com/cdn/shop/files/FCF8F5AA-A5D3-47B5-A420-4518C27DAE1E_2048x2048.png?v=1790045779",
          "https://tonrunning.com/cdn/shop/files/38214FDF-2C59-4BBE-A3CE-3884740D0C8E_2048x2048.png?v=1790045779"
        ]
      },
      {
        color: "Vert menthe / bleu",
        price: 6.42,
        images: [
          "https://tonrunning.com/cdn/shop/files/CF4771F7-120D-4173-A1CD-130BB07D3885_2048x2048.png?v=1790045807",
          "https://tonrunning.com/cdn/shop/files/593A4D9B-254F-4F7F-B050-DA47238642BA_2048x2048.png?v=1790045808"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== ENSEMBLE NIKE DIVISION ====================
  {
    id: "nike-ensemble-division",
    brand: "Nike",
    name: "Ensemble Nike Division",
    variants: [
      {
        color: "Noir",
        price: 7.13,
        images: [
          "https://tonrunning.com/cdn/shop/files/040CD79B-0962-4F80-A38A-823E1ADFDAEE_2048x2048.png?v=1789689593",
          "https://tonrunning.com/cdn/shop/files/FCF8F5AA-A5D3-47B5-A420-4518C27DAE1E_2048x2048.png?v=1790045779",
          "https://tonrunning.com/cdn/shop/files/38214FDF-2C59-4BBE-A3CE-3884740D0C8E_2048x2048.png?v=1790045779"
        ]
      },
      {
        color: "Noir et menthe / bleu",
        price: 12.00,
        images: [
          "https://tonrunning.com/cdn/shop/files/040CD79B-0962-4F80-A38A-823E1ADFDAEE_2048x2048.png?v=1789689593",
          "https://tonrunning.com/cdn/shop/files/CF4771F7-120D-4173-A1CD-130BB07D3885_2048x2048.png?v=1790045807",
          "https://tonrunning.com/cdn/shop/files/593A4D9B-254F-4F7F-B050-DA47238642BA_2048x2048.png?v=1790045808"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== ENSEMBLE NIKE TECH FLEECE ====================
  {
    id: "nike-tech-ensemble",
    brand: "Nike",
    name: "Ensemble Nike Tech Fleece",
    variants: [
      {
        color: "Gris",
        price: 9.54,
        images: [
          "https://asset.snipes.com/images/f_auto,q_80,d_fallback-sni.png/b_rgb:f8f8f8,c_pad,w_680,h_680/if_md:!is_ai_generated!_eq_!true!/l_ai_icon/fl_layer_apply,g_south_east,w_24,x_24,y_24/if_end/dpr_1.0/02375346_1/nike-tech-fleece-jogger-gris-44379-1",
          "https://asset.snipes.com/images/f_auto,q_80,d_fallback-sni.png/b_rgb:f8f8f8,c_pad,w_680,h_680/if_md:!is_ai_generated!_eq_!true!/l_ai_icon/fl_layer_apply,g_south_east,w_24,x_24,y_24/if_end/dpr_1.0/02375346_2/nike-tech-fleece-jogger-gris-44379-2",
          "https://asset.snipes.com/images/f_auto,q_80,d_fallback-sni.png/b_rgb:f8f8f8,c_pad,w_680,h_680/if_md:!is_ai_generated!_eq_!true!/l_ai_icon/fl_layer_apply,g_south_east,w_24,x_24,y_24/if_end/dpr_1.0/02375346_4/nike-tech-fleece-jogger-gris-44379-4",
          "https://asset.snipes.com/images/f_auto,q_80,d_fallback-sni.png/b_rgb:f8f8f8,c_pad,w_680,h_680/if_md:!is_ai_generated!_eq_!true!/l_ai_icon/fl_layer_apply,g_south_east,w_24,x_24,y_24/if_end/dpr_1.0/02375329_1/nike-tech-fleece-windrunner-gris-47019-1",
          "https://asset.snipes.com/images/f_auto,q_80,d_fallback-sni.png/b_rgb:f8f8f8,c_pad,w_680,h_680/if_md:!is_ai_generated!_eq_!true!/l_ai_icon/fl_layer_apply,g_south_east,w_24,x_24,y_24/if_end/dpr_1.0/02375346_7/nike-tech-fleece-jogger-gris-44379-7"
        ]
      },
      {
        color: "Noir",
        price: 9.54,
        images: [
          "https://i8.amplience.net/i/jpl/jd_719968_b?$prod404frFR$&qlt=default&fmt=auto&w=720&h=919",
          "https://i8.amplience.net/i/jpl/jd_719968_f?$prod404frFR$&qlt=default&fmt=auto&w=720&h=919"
        ]
      },
      {
        color: "Bleu",
        price: 9.54,
        images: [
          "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/8cb91373-5a37-43f4-ae39-f03ec17812bb/M+NK+TECH+FLC+PRO+CB+OH+PANT.png",
          "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/fc8a5a33-6f57-4c38-893f-9f443a273518/M+NK+TECH+FLC+PRO+CB+OH+PANT.png",
          "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco,u_9ddf04c7-2a9a-4d76-add1-d15af8f0263d,c_scale,fl_relative,w_1.0,h_1.0,fl_layer_apply/ba9722f6-e01b-43d4-9bc3-7a8ee1d81e96/M+NK+TECH+FLC+PRO+CB+OH+PANT.png"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== ENSEMBLE NIKE RUNNING ETE ====================
  {
    id: "nike-ete",
    brand: "Nike",
    name: "Ensemble Nike Running été — Short et T-shirt",
    variants: [
      {
        color: "Bleu",
        price: 2.56,
        images: [
          "https://dropcityparis.com/cdn/shop/files/photopageproduitnikeetebleu.png?v=1782133267"
        ]
      },
      {
        color: "Rose",
        price: 2.56,
        images: [
          "https://dropcityparis.com/cdn/shop/files/photo_page_produit_nike_ete_rose.png?v=1782133321"
        ]
      },
      {
        color: "Noir",
        price: 2.56,
        images: [
          "https://dropcityparis.com/cdn/shop/files/photo_page_produit_nike_ete_noir.png?v=1782133367"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== NIKE MIND 001 SLIDE ====================
  {
    id: "nike-mind-001-slide",
    brand: "Nike",
    name: "Nike Mind 001 Slide Black Chrome",
    price: 7.93,
    color: "Black Chrome",
    images: [
      "https://hypestore.fr/cdn/shop/files/Mind_001_-_Balck_Slide_10.png?v=1795080506&width=1280",
      "https://hypestore.fr/cdn/shop/files/q-NK-HQ4307-001_2.jpg?v=1794842732&width=640",
      "https://hypestore.fr/cdn/shop/files/q-NK-HQ4307-001_0.jpg?v=1794842731&width=640"
    ],
    sizes: [
      "34","34.5","35","35.5","36","36.5","37","37.5",
      "38","38.5","39","39.5","40","40.5","41","41.5",
      "42","42.5","43","43.5","44","44.5","45"
    ]
  },

  // ==================== NIKE PRO CAGOULE ====================
  {
    id: "nike-pro-cagoule",
    brand: "Nike",
    name: "Nike Pro Cagoule",
    price: 2.54,
    color: "Noir",
    images: [
      "https://i.ebayimg.com/images/g/r7MAAeSwsD9qJppR/s-l1600.webp",
      "https://i.ebayimg.com/images/g/0wYAAeSwmFJqJpqW/s-l1600.webp"
    ],
    sizes: ["S/M","L/XL"]
  },

  // ==================== GANTS NIKE ====================
  {
    id: "nike-gants",
    brand: "Nike",
    name: "Gants Nike",
    price: 2.54,
    color: "Noir",
    images: [
      "https://images.snowleader.com/cdn-cgi/image/f=auto,fit=scale-down,q=85/https://images.snowleader.com/media/catalog/product/cache/1/image/0dc2d03fe217f8c83829496872af24a0/N/K/NKAC00026_01_202607140437.jpg",
      "https://images.snowleader.com/cdn-cgi/image/f=auto,fit=scale-down,q=85/https://images.snowleader.com/media/catalog/product/cache/1/image/0dc2d03fe217f8c83829496872af24a0/N/K/NKAC00026_02_202607140437.jpg",
      "https://images.snowleader.com/cdn-cgi/image/f=auto,fit=scale-down,q=85/https://images.snowleader.com/media/catalog/product/cache/1/image/0dc2d03fe217f8c83829496872af24a0/N/K/NKAC00026_03_202607140437.jpg"
    ],
    sizes: ["S","M","L","XL"]
  },

  // ==================== PUMA ====================
  {
    id: "puma-veste-maroc",
    brand: "Puma",
    name: "Veste Maroc",
    variants: [
      {
        color: "Noir",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/Vestenoireauxlogosmarocains.png?v=1794088257&width=1200"
        ]
      },
      {
        color: "Blanc",
        price: 8.45,
        images: [
          "https://xclusivejerseys.com/cdn/shop/files/White_Morocco_hooded_windbreaker_showcase.png?v=1794846451&width=800"
        ]
      },
      {
        color: "Rose",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/Veste_rose_aux_logos_sportifs_ontv.png?v=1794088662&width=1200"
        ]
      },
      {
        color: "Vert",
        price: 8.45,
        images: [
          "https://maillotland.com/cdn/shop/files/Vestesportivementhesurparquetenbois.png?v=1794088214&width=1200"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== MONCLER ====================
  {
    id: "moncler-doudoune-sans-manches",
    brand: "Moncler",
    name: "Doudoune Moncler sans manches",
    price: 8.93,
    color: "Noir",
    images: [
      "https://moncler-cdn.thron.com/api/v1/content-delivery/shares/dpx6uv/contents/L29541A00039597Z8999_F/image/doudoune-sans-manches-a-capuche-ania-fille-noir-moncler-0.jpg?w=1800&q_auto=highest",
      "https://moncler-cdn.thron.com/api/v1/content-delivery/shares/dpx6uv/contents/L29541A00039597Z8999_2/image/doudoune-sans-manches-a-capuche-ania-fille-noir-moncler-2.jpg?w=1800&q_auto=highest"
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },

  // ==================== C.P. COMPANY ====================
  {
    id: "cp-pullover",
    brand: "C.P. Company",
    name: "Pullover C.P. Company",
    variants: [
      {
        color: "Noir",
        price: 6.34,
        images: [
          "https://www.yoox.com/images/items/14/14493809dp_14_f.jpg?impolicy=crop&width=387&height=490"
        ]
      },
      {
        color: "Blanc",
        price: 6.34,
        images: [
          "https://www.yoox.com/images/items/14/14493809pk_14_f.jpg?impolicy=crop&width=387&height=490"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "cp-beanie",
    brand: "C.P. Company",
    name: "Bonnet en mérinos",
    price: 4.86,
    color: "Noir",
    images: [
      "https://d3vfig6e0r0snz.cloudfront.net/rcYjnYuenaTH5vyDF/images/products/a71a15cceb4196f36208123c79023614.jpg"
    ],
    sizes: ["Taille unique"]
  },

  // ==================== STONE ISLAND ====================
  {
    id: "stone-pull",
    brand: "Stone Island",
    name: "Stone Island Pull",
    variants: [
      {
        color: "Noir",
        price: 3.46,
        images: [
          "https://cdn-images.farfetch-contents.com/39/97/85/22/39978522_99261882_1000.jpg?ov=lightgrey"
        ]
      },
      {
        color: "Blanc",
        price: 3.46,
        images: [
          "https://cdn-images.farfetch-contents.com/25/37/28/56/25372856_75614274_1000.jpg?ov=lightgrey"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "stone-tee",
    brand: "Stone Island",
    name: "Stone Island Cotton T-shirt",
    variants: [
      {
        color: "Noir",
        price: 1.46,
        images: [
          "https://i.etsystatic.com/54513826/r/il/d0b87b/7533878689/il_1588xN.7533878689_639l.jpg"
        ]
      },
      {
        color: "Blanc",
        price: 1.46,
        images: [
          "https://cdn-images.farfetch-contents.com/25/37/28/56/25372856_75614301_1000.jpg?ov=lightgrey"
        ]
      }
    ],
    sizes: ["XS","S","M","L","XL","XXL","XXXL"]
  },
  {
    id: "stone-island-bonnet",
    brand: "Stone Island",
    name: "Bonnet Stone Island",
    price: 1.24,
    color: "Noir",
    images: [
      "https://i.ebayimg.com/images/g/cxMAAeSwR8xrDCGt/s-l1600.webp"
    ],
    sizes: ["Taille unique"]
  },
  {
    id: "louis-vuitton-bonnet",
    brand: "Louis Vuitton",
    name: "Bonnet Louis Vuitton",
    price: 4.83,
    color: "Gris",
    images: [
      "https://i.ebayimg.com/images/g/B6sAAeSwm7trCJ3V/s-l1600.webp",
      "https://i.ebayimg.com/images/g/2ZEAAeSwHC1rCJg5/s-l1600.webp",
      "https://i.ebayimg.com/images/g/AXsAAeSwy6ZrCJgp/s-l1600.webp",
      "https://i.ebayimg.com/images/g/CUMAAeSw6eRrCJgp/s-l1600.webp"
    ],
    sizes: ["Taille unique"]
  },

  // ==================== UNDER ARMOUR ====================
  {
    id: "ua-tech-boy",
    brand: "Under Armour",
    name: "UA Tech 2.0",
    variants: [
      {
        color: "Blanc",
        price: 3.46,
        images: [
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-100_HF?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0",
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-100_HB?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0"
        ]
      },
      {
        color: "Bleu",
        price: 3.46,
        images: [
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-482_HF?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0",
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-482_HB?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0"
        ]
      },
      {
        color: "Noir motif",
        price: 3.46,
        images: [
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-003_HF?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0",
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-003_HB?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0"
        ]
      },
      {
        color: "Orange",
        price: 3.46,
        images: [
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-808_HB?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0",
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-808_HS?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0"
        ]
      },
      {
        color: "Rose",
        price: 3.46,
        images: [
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-673_HB?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0",
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-673_HS?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0"
        ]
      },
      {
        color: "Noir sans motif",
        price: 3.46,
        images: [
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-001_HB?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0",
          "https://underarmour.scene7.com/is/image/Underarmour/PS1363284-001_HF?rp=standard-0pad%7Cpdp&qlt=85&bgc=f0f0f0&wid=800&hei=1000&op_usm=1.75%2C0.3%2C2%2C0"
        ]
      }
    ],
    sizes: ["S","M","L","XL"]
  },
  
{
  id: "ua-storm",
  brand: "Under Armour",
  name: "UA Storm ColdGear Infrared Shield 2.0",
  variants: [
{
  color: "Noir",
  price: 17.99,
  images: [
    "https://m.media-amazon.com/images/I/510B9y7UpfL._AC_SX569_.jpg",
    "https://m.media-amazon.com/images/I/51XfYjekF0L._AC_SX569_.jpg"
  ]
},
    {
      color: "Gris",
      price: 17.99,
      images: [
        "https://m.media-amazon.com/images/I/515qpZJbN-L._AC_SX569_.jpg",
        "https://m.media-amazon.com/images/I/51-XMsGQYyL._AC_SX569_.jpg"
      ]
    }
  ],
  sizes: ["XS","S","M","L","XL","XXL","XXXL"]
}
];


/* BOUTIQUE */

function getVariants(product) {
  return product.variants || [{
    color: product.color || "Unique",
    price: product.price,
    images: product.images
  }];
}

function renderProducts() {
  const grid = $("product-grid");
  if (!grid) return;

  grid.innerHTML = products.map(product => {
    const variant = getVariants(product)[0];

    return `
      <article class="product-card">
        <img
          src="${escapeHTML(variant.images[0])}"
          alt="${escapeHTML(product.name)}"
          data-product="${escapeHTML(product.id)}"
        >

        <h3>${escapeHTML(product.name)}</h3>
        <p>${escapeHTML(product.brand)}</p>
        <strong>${money(variant.price)}</strong>

        <button class="primary-btn" data-product="${escapeHTML(product.id)}">
          VOIR LE PRODUIT
        </button>
      </article>
    `;
  }).join("");

  grid.querySelectorAll("[data-product]").forEach(element => {
    element.addEventListener("click", () =>
      openProduct(element.dataset.product)
    );
  });
}

function openProduct(id) {
  activeProduct = products.find(product => product.id === id);
  activeImageIndex = 0;

  if (!activeProduct) return;

  renderProductDetail();
  openOverlay("product-overlay");
}

function renderProductDetail() {
  const product = activeProduct;
  const variants = getVariants(product);
  const variant = variants[0];

  $("product-detail").innerHTML = `
    <h2>${escapeHTML(product.name)}</h2>
    <p>${escapeHTML(product.brand)}</p>

    <img
      class="product-detail-image"
      id="detail-image"
      src="${escapeHTML(variant.images[0])}"
      alt="${escapeHTML(product.name)}"
    >

    <div class="detail-arrows">
      <button id="previous-image">← Précédente</button>
      <span id="image-position">1 / ${variant.images.length}</span>
      <button id="next-image">Suivante →</button>
    </div>

    <p><strong id="detail-price">${money(variant.price)}</strong></p>

    <label class="form-label">Couleur</label>
    <select class="form-field" id="detail-color">
      ${variants.map((v, i) =>
        `<option value="${i}">${escapeHTML(v.color)}</option>`
      ).join("")}
    </select>

    <label class="form-label">Taille</label>
    <select class="form-field" id="detail-size">
      ${(product.sizes || ["Taille unique"]).map(size =>
        `<option>${escapeHTML(size)}</option>`
      ).join("")}
    </select>

    <button class="primary-btn" id="add-to-cart">
      AJOUTER AU PANIER
    </button>
  `;

  $("detail-color").addEventListener("change", () => {
    activeImageIndex = 0;
    updateProductImage();
  });

  $("previous-image").addEventListener("click", () => {
    const images =
      getVariants(product)[Number($("detail-color").value)].images;

    activeImageIndex =
      (activeImageIndex - 1 + images.length) % images.length;

    updateProductImage();
  });

  $("next-image").addEventListener("click", () => {
    const images =
      getVariants(product)[Number($("detail-color").value)].images;

    activeImageIndex = (activeImageIndex + 1) % images.length;

    updateProductImage();
  });

  $("add-to-cart").addEventListener("click", addSelectedProductToCart);
}

function updateProductImage() {
  const variant =
    getVariants(activeProduct)[Number($("detail-color").value)];

  $("detail-image").src = variant.images[activeImageIndex];
  $("detail-price").textContent = money(variant.price);

  $("image-position").textContent =
    `${activeImageIndex + 1} / ${variant.images.length}`;
}

function addSelectedProductToCart() {
  const product = activeProduct;
  const variant =
    getVariants(product)[Number($("detail-color").value)];

  const size = $("detail-size").value;
  const key = `${product.id}-${variant.color}-${size}`;
  const existing = cart.find(item => item.key === key);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      key,
      productId: product.id,
      name: product.name,
      brand: product.brand,
      color: variant.color,
      size,
      price: Number(variant.price),
      quantity: 1
    });
  }

  saveCart();
  closeOverlay("product-overlay");
  openOverlay("cart-overlay");
}

/* PANIER */

function cartSubtotal() {
  return cart.reduce(
    (sum, item) =>
      sum + Number(item.price) * Number(item.quantity),
    0
  );
}

function shippingCost() {
  if (!cart.length || cartSubtotal() >= FREE_SHIPPING_FROM) {
    return 0;
  }

  return SHIPPING_PRICE;
}

function cartTotal() {
  return Number((cartSubtotal() + shippingCost()).toFixed(2));
}

function saveCart() {
  localStorage.setItem("polbuy-cart", JSON.stringify(cart));

  if ($("cart-count")) {
    $("cart-count").textContent =
      cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  renderCart();
}

function renderCart() {
  const container = $("cart-items");
  if (!container) return;

  if (!cart.length) {
    container.innerHTML = "<p>Ton panier est vide.</p>";
    $("cart-total").innerHTML = "";
    $("checkout-area").innerHTML = "";
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="cart-line">
      <div>
        <strong>${escapeHTML(item.name)}</strong><br>

        <small>
          ${escapeHTML(item.color)}
          · Taille ${escapeHTML(item.size)}
          · Qté ${Number(item.quantity)}
        </small><br>

        <strong>${money(item.price * item.quantity)}</strong>
      </div>

      <button class="small-btn" data-remove="${escapeHTML(item.key)}">
        Retirer
      </button>
    </div>
  `).join("");

  container.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      cart = cart.filter(item => item.key !== button.dataset.remove);
      saveCart();
    });
  });

  const subtotal = cartSubtotal();
  const shipping = shippingCost();
  const total = cartTotal();

  $("cart-total").innerHTML = `
    <p>Sous-total : <strong>${money(subtotal)}</strong></p>
    <p>
      Livraison :
      <strong>${shipping === 0 ? "Offerte" : money(shipping)}</strong>
    </p>
    <h3>TOTAL : ${money(total)}</h3>
  `;

  $("checkout-area").innerHTML = `
    <div class="notice">
      La commande reste en attente jusqu'à vérification réelle du paiement.
    </div>

    <label class="form-label">Adresse de livraison</label>
    <textarea
      id="delivery-address"
      class="form-field"
      placeholder="Nom, rue, code postal, ville, pays"
    ></textarea>

    <label class="form-label">Téléphone (facultatif)</label>
    <input id="delivery-phone" class="form-field">

    <a
      class="primary-btn"
      style="display:block;text-align:center;text-decoration:none"
      href="${PAYPAL_BASE}/${total.toFixed(2)}"
      target="_blank"
      rel="noopener"
    >
      PAYER ${money(total)} AVEC PAYPAL
    </a>

    <button class="primary-btn" id="place-order">
      ENREGISTRER MA COMMANDE
    </button>
  `;

  $("place-order").addEventListener("click", placeOrder);
}

async function placeOrder() {
  if (!currentUser) {
    alert("Connecte-toi avant de commander.");
    openAccount();
    return;
  }

  if (!cart.length) {
    return alert("Ton panier est vide.");
  }

  const address = $("delivery-address").value.trim();
  const phone = $("delivery-phone").value.trim();

  if (!address) {
    return alert("Indique ton adresse de livraison.");
  }

  const subtotal = Number(cartSubtotal().toFixed(2));
  const shipping = Number(shippingCost().toFixed(2));
  const total = Number(cartTotal().toFixed(2));

  const order = {
    userId: currentUser.uid,
    customerName: currentUser.displayName || currentUser.email,
    customerEmail: currentUser.email,
    address,
    phone,
    items: cart.map(item => ({ ...item })),
    subtotal,
    shipping,
    total,
    paymentMethod: "PayPal",
    paymentVerified: false,
    status: "En attente de vérification du paiement",
    carrier: "",
    trackingNumber: "",
    trackingStatus: "",
    trackingLocation: "",
    estimatedDelivery: "",
    createdAt: serverTimestamp()
  };

  try {
    const result = await addDoc(collection(db, "orders"), order);

    cart = [];
    saveCart();
    closeOverlay("cart-overlay");

    alert(
      "Commande enregistrée : " + result.id +
      "\nTotal : " + money(total) +
      "\nLe paiement reste à vérifier manuellement."
    );

    openAccount();

  } catch (error) {
    console.error(error);
    alert("Erreur lors de l'enregistrement : " + error.message);
  }
}

/* COMPTE CLIENT ET DEMANDE DE PRODUIT */

function openAccount() {
  renderAccount();
  openOverlay("account-overlay");
}

$("account-open")?.addEventListener("click", openAccount);

function renderAccount() {
  const area = $("account-content");
  if (!area) return;

  if (!currentUser) {
    area.innerHTML = `
      <h3>Connexion</h3>

      <label class="form-label">E-mail</label>
      <input id="auth-email" class="form-field" type="email">

      <label class="form-label">Mot de passe</label>
      <input id="auth-password" class="form-field" type="password">

      <button class="primary-btn" id="login-btn">
        SE CONNECTER
      </button>

      <button class="primary-btn" id="register-btn">
        CRÉER UN COMPTE
      </button>

      <button class="primary-btn" id="google-btn">
        CONTINUER AVEC GOOGLE
      </button>

      <div id="auth-error"></div>
    `;

    $("login-btn").addEventListener("click", () => emailAuth(false));
    $("register-btn").addEventListener("click", () => emailAuth(true));
    $("google-btn").addEventListener("click", googleLogin);

    return;
  }

  area.innerHTML = `
    <p>
      Connecté avec :
      <strong>${escapeHTML(currentUser.email)}</strong>
    </p>

    <section class="account-section">
      <h3>Mes commandes</h3>
      <div id="customer-orders">Chargement...</div>
    </section>

    <section class="account-section">
      <h3>Demander un produit</h3>

      <p>
        Tu recherches un article qui n'est pas dans la boutique ?
        Envoie-nous ta demande ici, nous ajouterons l'article sous 24h.
      </p>

      <form id="account-request-form">
        <label class="form-label">Ton nom</label>
        <input
          class="form-field"
          name="name"
          required
          value="${escapeHTML(currentUser.displayName || "")}"
        >

        <label class="form-label">Ton e-mail</label>
        <input
          class="form-field"
          name="email"
          type="email"
          required
          value="${escapeHTML(currentUser.email || "")}"
        >

        <label class="form-label">Marque recherchée</label>
        <input
          class="form-field"
          name="brand"
          required
          placeholder="Ex : Nike, Adidas..."
        >

        <label class="form-label">Nom du produit</label>
        <input
          class="form-field"
          name="product"
          required
          placeholder="Nom de l'article"
        >

        <label class="form-label">Description ou lien (facultatif)</label>
        <textarea
          class="form-field"
          name="description"
          placeholder="Décris le produit ou colle un lien"
        ></textarea>

        <button class="primary-btn" type="submit">
          ENVOYER MA DEMANDE
        </button>

        <p id="account-request-message" role="status"></p>
      </form>
    </section>

    <button class="primary-btn" id="logout-btn">
      SE DÉCONNECTER
    </button>
  `;

  $("logout-btn").addEventListener("click", () => signOut(auth));

  const requestForm = $("account-request-form");

  requestForm.addEventListener("submit", async event => {
    event.preventDefault();

    const formElement = event.currentTarget;
    const message = $("account-request-message");
    const submitButton =
      formElement.querySelector('button[type="submit"]');

    const form = new FormData(formElement);

    const request = {
      userId: currentUser.uid,
      name: String(form.get("name") || "").trim(),
      email: String(form.get("email") || "").trim(),
      brand: String(form.get("brand") || "").trim(),
      product: String(form.get("product") || "").trim(),
      description: String(form.get("description") || "").trim(),
      createdAt: serverTimestamp()
    };

    if (
      !request.name ||
      !request.email ||
      !request.brand ||
      !request.product
    ) {
      message.textContent = "Complète les champs obligatoires.";
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "ENVOI EN COURS...";

    try {
      await addDoc(collection(db, "productRequests"), request);

      const sent = await sendEmail(TEMPLATE_PRODUCT_REQUEST, {
        to_email: ADMIN_EMAIL,
        customer_name: request.name,
        customer_email: request.email,
        brand: request.brand,
        product: request.product,
        description: request.description
      });

      formElement.reset();

      message.textContent = sent
        ? "Demande enregistrée et e-mail envoyé à POL BUY."
        : "Demande enregistrée dans ton compte, mais l'e-mail n'a pas été envoyé. POL BUY pourra retrouver la demande dans Firebase.";

      formElement.elements.email.value = currentUser.email || "";

    } catch (error) {
      console.error("Erreur demande produit :", error);
      message.textContent = "Erreur : " + error.message;

    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "ENVOYER MA DEMANDE";
    }
  });

  loadCustomerOrders();
}

async function emailAuth(register) {
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;

  try {
    if (!email || !password) {
      throw new Error("Complète les champs.");
    }

    if (register) {
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }

  } catch (error) {
    $("auth-error").textContent = error.message;
  }
}

async function googleLogin() {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    $("auth-error").textContent = error.message;
  }
}

async function loadCustomerOrders() {
  if (!currentUser) return;

  const target = $("customer-orders");
  if (!target) return;

  try {
    const q = query(
      collection(db, "orders"),
      where("userId", "==", currentUser.uid)
    );

    const snap = await getDocs(q);
    target.innerHTML = "";

    if (snap.empty) {
      target.textContent = "Aucune commande pour le moment.";
      return;
    }

    snap.forEach(orderDoc => {
      const order = orderDoc.data();
      const div = document.createElement("div");

      div.className = "admin-order";

      div.innerHTML = `
        <div>
          <strong>
            Commande ${escapeHTML(orderDoc.id.slice(0, 8))}
          </strong><br>

          <small>${escapeHTML(order.status)}</small><br>

          <small>
            Transporteur :
            ${escapeHTML(order.carrier || "Non renseigné")}
          </small><br>

          <small>
            Suivi :
            ${escapeHTML(order.trackingNumber || "Non renseigné")}
          </small><br>

          <small>${escapeHTML(order.trackingStatus || "")}</small><br>

          <small>
            Livraison estimée :
            ${escapeHTML(order.estimatedDelivery || "Non renseignée")}
          </small>
        </div>

        <strong>${money(order.total)}</strong>
      `;

      target.appendChild(div);
    });

  } catch (error) {
    console.error(error);
    target.textContent = "Impossible de charger les commandes.";
  }
}

/* ADMINISTRATION : COMMANDES */

$("admin-open")?.addEventListener("click", async () => {
  if (!isAdmin()) {
    return alert("Accès réservé à l'administrateur.");
  }

  openOverlay("admin-overlay");
  await renderAdmin();
});

async function renderAdmin() {
  if (!isAdmin()) return;

  const area = $("admin-content");
  if (!area) return;

  area.innerHTML = "<p>Chargement...</p>";

  try {
    const snap = await getDocs(
      query(collection(db, "orders"), orderBy("createdAt", "desc"))
    );

    area.innerHTML = "";
    adminOrdersCache.clear();

    let ordersHTML = "";

    snap.forEach(orderDoc => {
      const o = orderDoc.data();
      const id = orderDoc.id;

      adminOrdersCache.set(id, o);

      const statuses = [
        "En attente de vérification du paiement",
        "Payée — paiement vérifié",
        "Préparation",
        "Expédiée",
        "Livrée",
        "Annulée"
      ];

      ordersHTML += `
        <div class="admin-order" style="display:block">
          <strong>Commande ${escapeHTML(id)}</strong>

          <p>
            Client :
            ${escapeHTML(o.customerName)}
            —
            ${escapeHTML(o.customerEmail)}
          </p>

          <p>Adresse : ${escapeHTML(o.address)}</p>

          <p>
            Articles :
            ${(o.items || []).map(i =>
              `${escapeHTML(i.name)} (${escapeHTML(i.color)}, ${escapeHTML(i.size)}) × ${Number(i.quantity)}`
            ).join("<br>")}
          </p>

          <p><strong>Total : ${money(o.total)}</strong></p>

          <p>
            Paiement vérifié :
            ${o.paymentVerified ? "Oui" : "Non"}
          </p>

          <label class="form-label">Statut</label>

          <select class="form-field" id="status-${escapeHTML(id)}">
            ${statuses.map(s =>
              `<option ${o.status === s ? "selected" : ""}>${escapeHTML(s)}</option>`
            ).join("")}
          </select>

          <label class="form-label">Transporteur</label>
          <input
            class="form-field"
            id="carrier-${escapeHTML(id)}"
            value="${escapeHTML(o.carrier || "")}"
          >

          <label class="form-label">Numéro de suivi</label>
          <input
            class="form-field"
            id="tracking-${escapeHTML(id)}"
            value="${escapeHTML(o.trackingNumber || "")}"
          >

          <label class="form-label">État du suivi</label>
          <input
            class="form-field"
            id="trackstatus-${escapeHTML(id)}"
            value="${escapeHTML(o.trackingStatus || "")}"
          >

          <label class="form-label">Localisation</label>
          <input
            class="form-field"
            id="location-${escapeHTML(id)}"
            value="${escapeHTML(o.trackingLocation || "")}"
          >

          <label class="form-label">Livraison estimée</label>
          <input
            class="form-field"
            id="delivery-${escapeHTML(id)}"
            value="${escapeHTML(o.estimatedDelivery || "")}"
          >

          <button class="primary-btn" data-save="${escapeHTML(id)}">
            ENREGISTRER
          </button>

          <button
            class="primary-btn"
            style="background:#c62828;color:white;margin-top:8px"
            data-delete-order="${escapeHTML(id)}"
          >
            SUPPRIMER LA COMMANDE
          </button>
        </div>
      `;
    });

    area.innerHTML = `
      <section>
        <h3>Commandes (${snap.size})</h3>
        ${ordersHTML || "<p>Aucune commande.</p>"}
      </section>
    `;

    area.querySelectorAll("[data-save]").forEach(button => {
      button.addEventListener("click", () =>
        saveOrderChanges(button.dataset.save)
      );
    });

    area.querySelectorAll("[data-delete-order]").forEach(button => {
      button.addEventListener("click", () =>
        deleteOrder(button.dataset.deleteOrder)
      );
    });

  } catch (error) {
    console.error(error);
    area.innerHTML =
      "Erreur de chargement : " + escapeHTML(error.message);
  }
}

/* SUPPRIMER UNE COMMANDE — AUCUNE CONDITION DE LIVRAISON */

async function deleteOrder(id) {
  if (!isAdmin()) {
    return alert("Accès refusé.");
  }

  const confirmed = confirm(
    "Veux-tu vraiment supprimer définitivement cette commande ?"
  );

  if (!confirmed) return;

  try {
    await deleteDoc(doc(db, "orders", id));

    adminOrdersCache.delete(id);

    alert("Commande supprimée avec succès.");

    await renderAdmin();

  } catch (error) {
    console.error("Erreur suppression commande :", error);
    alert("Impossible de supprimer la commande : " + error.message);
  }
}

/* ENREGISTRER LES MODIFICATIONS D'UNE COMMANDE */

async function saveOrderChanges(id) {
  if (!isAdmin()) {
    return alert("Accès refusé.");
  }

  const oldOrder = adminOrdersCache.get(id);

  if (!oldOrder) {
    return alert("Commande introuvable.");
  }

  const status = $(`status-${id}`).value;

  if (
    status === "Payée — paiement vérifié" &&
    !oldOrder.paymentVerified
  ) {
    if (!confirm(
      "As-tu réellement vérifié que le paiement est arrivé sur ton compte ?"
    )) {
      return;
    }
  }

  const carrier = $(`carrier-${id}`).value.trim();
  const trackingNumber = $(`tracking-${id}`).value.trim();
  const trackingStatus = $(`trackstatus-${id}`).value.trim();
  const trackingLocation = $(`location-${id}`).value.trim();
  const estimatedDelivery = $(`delivery-${id}`).value.trim();

  const customerEmail =
    oldOrder.customerEmail || oldOrder.email || "";

  try {
    await updateDoc(doc(db, "orders", id), {
      status,
      paymentVerified: status === "Payée — paiement vérifié",
      carrier,
      trackingNumber,
      trackingStatus,
      trackingLocation,
      estimatedDelivery,
      updatedAt: serverTimestamp()
    });

    const trackingChanged =
      trackingNumber !== (oldOrder.trackingNumber || "") ||
      trackingStatus !== (oldOrder.trackingStatus || "") ||
      trackingLocation !== (oldOrder.trackingLocation || "") ||
      estimatedDelivery !== (oldOrder.estimatedDelivery || "") ||
      carrier !== (oldOrder.carrier || "");

    if (trackingChanged && (trackingNumber || trackingStatus)) {

      if (!customerEmail) {
        alert(
          "Commande enregistrée, mais aucun e-mail client n'est enregistré pour cette commande."
        );
        await renderAdmin();
        return;
      }

      const sent = await sendEmail(TEMPLATE_TRACKING, {
        to_email: customerEmail,
        customer_email: customerEmail,
        customer_name: oldOrder.customerName || "Client",
        order_id: id,
        order_status: status,
        status_message: trackingStatus || "Le suivi de votre commande a été mis à jour.",
        carrier: carrier || "À confirmer",
        tracking_number: trackingNumber || "En attente",
        tracking_status: trackingStatus || "",
        tracking_location: trackingLocation || "",
        estimated_delivery: estimatedDelivery || ""
      });

      alert(
        sent
          ? "Commande enregistrée et e-mail de suivi envoyé."
          : "Commande enregistrée, mais e-mail non envoyé. Vérifie EmailJS."
      );

    } else {
      alert("Commande mise à jour. Aucun changement de suivi détecté.");
    }

    await renderAdmin();

  } catch (error) {
    console.error("ERREUR SUIVI :", error);
    alert("Erreur : " + error.message);
  }
}

/* OUVERTURE DU PANIER ET FERMETURE DES FENÊTRES */

$("cart-open")?.addEventListener("click", () => {
  renderCart();
  openOverlay("cart-overlay");
});

function openOverlay(id) {
  $(id)?.classList.add("show");
}

function closeOverlay(id) {
  $(id)?.classList.remove("show");
}

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () =>
    closeOverlay(button.dataset.close)
  );
});

document.querySelectorAll(".overlay").forEach(overlay => {
  overlay.addEventListener("click", event => {
    if (event.target === overlay) {
      overlay.classList.remove("show");
    }
  });
});

/* CONNEXION */

onAuthStateChanged(auth, user => {
  currentUser = user;

  $("admin-open")?.classList.toggle("hidden", !isAdmin());

  if ($("account-overlay")?.classList.contains("show")) {
    renderAccount();
  }
});

/* DÉMARRAGE */

renderProducts();
saveCart();
/* ==========================================
   ÉVÉNEMENTS SAISONNIERS POL BUY
   HALLOWEEN - NOËL - PÂQUES
   DÉBUT : 21 JOURS AVANT LA FÊTE
   DURÉE : 28 JOURS AU TOTAL
   -40 % ET LIVRAISON GRATUITE
========================================== */

const seasonalEvents = {
  halloween: {
    name: "Halloween",
    emoji: "🎃",
    message: "HALLOWEEN CHEZ POL BUY",
    background: "linear-gradient(120deg, #351044, #70234f 55%, #e87518)",
    color: "#fff4df",
    accent: "#ff8a24"
  },

  christmas: {
    name: "Noël",
    emoji: "🎄",
    message: "LA MAGIE DE NOËL CHEZ POL BUY",
    background: "linear-gradient(120deg, #0d3b35, #176b58 55%, #d7eee7)",
    color: "#ffffff",
    accent: "#d8f4eb"
  },

  easter: {
    name: "Pâques",
    emoji: "🐰",
    message: "LA CHASSE AUX OFFRES DE PÂQUES",
    background: "linear-gradient(120deg, #f8d9e8, #e6dcff 55%, #d9f3e5)",
    color: "#49304f",
    accent: "#8c5a9e"
  }
};

let seasonalTest = "auto";
let seasonalCurrentEvent = null;

const SEASONAL_DISCOUNT_RATE = 0.40;

/* ==========================================
   CALCUL DE LA DATE DE PÂQUES
========================================== */

function getEasterDate(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(year, month - 1, day, 12, 0, 0);
}

/* ==========================================
   PÉRIODE DES ÉVÉNEMENTS
   Début : 21 jours avant la fête
   Fin : 28 jours après le début
   Fin exclusive : les promotions s'arrêtent
   à minuit après le 28e jour.
========================================== */

function getSeasonPeriod(key, holidayDate) {
  const start = new Date(holidayDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 21);

  const end = new Date(start);
  end.setDate(end.getDate() + 28);

  return { key, start, end };
}

/* ==========================================
   DATES DE TOUS LES ÉVÉNEMENTS
========================================== */

function getAllSeasonPeriods() {
  const year = new Date().getFullYear();
  const periods = [];

  for (let y = year - 1; y <= year + 2; y++) {
    periods.push(
      getSeasonPeriod("halloween", new Date(y, 9, 31)),
      getSeasonPeriod("christmas", new Date(y, 11, 25)),
      getSeasonPeriod("easter", getEasterDate(y))
    );
  }

  return periods;
}

/* ==========================================
   DÉTECTION AUTOMATIQUE DES SAISONS
========================================== */

function getAutomaticSeason() {
  const now = new Date();

  for (const period of getAllSeasonPeriods()) {
    if (now >= period.start && now < period.end) {
      return period.key;
    }
  }

  return null;
}

/* ==========================================
   PROCHAIN DÉBUT DE PROMOTION
   LE COMPTE À REBOURS VA JUSQU'AU DÉBUT
   DES 28 JOURS DE PROMOTION.
========================================== */

function getNextHoliday() {
  const now = new Date();

  const upcoming = getAllSeasonPeriods()
    .filter(period => period.start > now)
    .sort((a, b) => a.start - b.start);

  if (upcoming.length) {
    return {
      key: upcoming[0].key,
      date: upcoming[0].start
    };
  }

  return null;
}

/* ==========================================
   RÉDUCTION SAISONNIÈRE
========================================== */

function getSeasonalDiscount() {
  return seasonalCurrentEvent
    ? SEASONAL_DISCOUNT_RATE
    : 0;
}

function getDiscountedSubtotal() {
  return Number(
    (cartSubtotal() * (1 - getSeasonalDiscount())).toFixed(2)
  );
}

/* ==========================================
   LIVRAISON
   Gratuite pendant les événements.
   Sinon : règles normales du site.
========================================== */

shippingCost = function () {
  if (!cart.length) return 0;

  if (seasonalCurrentEvent) {
    return 0;
  }

  if (cartSubtotal() >= FREE_SHIPPING_FROM) {
    return 0;
  }

  return SHIPPING_PRICE;
};

/* ==========================================
   TOTAL DU PANIER
========================================== */

cartTotal = function () {
  return Number(
    (getDiscountedSubtotal() + shippingCost()).toFixed(2)
  );
};

/* ==========================================
   AFFICHAGE DU PANIER
========================================== */

renderCart = function () {
  const container = $("cart-items");
  if (!container) return;

  if (!cart.length) {
    container.innerHTML = "<p>Ton panier est vide.</p>";
    $("cart-total").innerHTML = "";
    $("checkout-area").innerHTML = "";
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="cart-line">
      <div>
        <strong>${escapeHTML(item.name)}</strong><br>

        <small>
          ${escapeHTML(item.color)} · Taille ${escapeHTML(item.size)}
          · Qté ${Number(item.quantity)}
        </small><br>

        <strong>${money(item.price * item.quantity)}</strong>
      </div>

      <button class="small-btn" data-remove="${escapeHTML(item.key)}">
        Retirer
      </button>
    </div>
  `).join("");

  container.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      cart = cart.filter(item => item.key !== button.dataset.remove);
      saveCart();
    });
  });

  const subtotal = Number(cartSubtotal().toFixed(2));

  const discount = Number(
    (subtotal * getSeasonalDiscount()).toFixed(2)
  );

  const discountedSubtotal = getDiscountedSubtotal();
  const shipping = shippingCost();
  const total = cartTotal();

  $("cart-total").innerHTML = `
    <p>
      Sous-total :
      <strong>${money(subtotal)}</strong>
    </p>

    ${discount > 0 ? `
      <p style="color:#16834a">
        Réduction 40 % :
        <strong>−${money(discount)}</strong>
      </p>
    ` : ""}

    <p>
      Livraison :
      <strong>
        ${shipping === 0 ? "GRATUITE" : money(shipping)}
      </strong>
    </p>

    <p>
      Sous-total après réduction :
      <strong>${money(discountedSubtotal)}</strong>
    </p>

    <h3>TOTAL : ${money(total)}</h3>
  `;

  $("checkout-area").innerHTML = `
    <div class="notice">
      La commande reste en attente jusqu'à vérification réelle du paiement.
    </div>

    <label class="form-label">Adresse de livraison</label>

    <textarea
      id="delivery-address"
      class="form-field"
      placeholder="Nom, rue, code postal, ville, pays"
    ></textarea>

    <label class="form-label">Téléphone (facultatif)</label>

    <input id="delivery-phone" class="form-field">

    <a
      class="primary-btn"
      style="display:block;text-align:center;text-decoration:none"
      href="${PAYPAL_BASE}/${total.toFixed(2)}"
      target="_blank"
      rel="noopener"
    >
      PAYER ${money(total)} AVEC PAYPAL
    </a>

    <button class="primary-btn" id="place-order">
      ENREGISTRER MA COMMANDE
    </button>
  `;

  $("place-order").addEventListener("click", placeOrder);
};

/* ==========================================
   ENREGISTREMENT DE LA COMMANDE
========================================== */

placeOrder = async function () {
  if (!currentUser) {
    alert("Connecte-toi avant de commander.");
    openAccount();
    return;
  }

  if (!cart.length) {
    return alert("Ton panier est vide.");
  }

  const address = $("delivery-address").value.trim();
  const phone = $("delivery-phone").value.trim();

  if (!address) {
    return alert("Indique ton adresse de livraison.");
  }

  const subtotal = Number(cartSubtotal().toFixed(2));

  const discount = Number(
    (subtotal * getSeasonalDiscount()).toFixed(2)
  );

  const shipping = Number(shippingCost().toFixed(2));
  const total = Number(cartTotal().toFixed(2));

  const order = {
    userId: currentUser.uid,
    customerName: currentUser.displayName || currentUser.email,
    customerEmail: currentUser.email,

    address,
    phone,

    items: cart.map(item => ({ ...item })),

    subtotal,
    discount,
    discountRate: getSeasonalDiscount(),
    seasonalEvent: seasonalCurrentEvent || "",

    shipping,
    total,

    paymentMethod: "PayPal",
    paymentVerified: false,
    status: "En attente de vérification du paiement",

    carrier: "",
    trackingNumber: "",
    trackingStatus: "",
    trackingLocation: "",
    estimatedDelivery: "",

    createdAt: serverTimestamp()
  };

  try {
    const result = await addDoc(
      collection(db, "orders"),
      order
    );

    cart = [];
    saveCart();

    closeOverlay("cart-overlay");

    alert(
      "Commande enregistrée : " + result.id +
      "\nTotal : " + money(total) +
      "\nLe paiement reste à vérifier manuellement."
    );

    openAccount();

  } catch (error) {
    console.error(error);
    alert("Erreur lors de l'enregistrement : " + error.message);
  }
};

/* ==========================================
   STYLES DES SAISONS
========================================== */

function installSeasonalStyles() {
  if (document.getElementById("pol-seasonal-styles")) return;

  const style = document.createElement("style");
  style.id = "pol-seasonal-styles";

  style.textContent = `
    #pol-season-banner {
      display: none;
      position: relative;
      isolation: isolate;
      overflow: hidden;
      width: 100%;
      box-sizing: border-box;
      padding: 26px 18px;
      text-align: center;
      font-size: clamp(20px, 3vw, 30px);
      font-weight: 900;
      letter-spacing: 1px;
      border-bottom: 4px solid var(--pol-season-accent, #fff);
    }

    #pol-season-banner .pol-season-subtitle {
      display: block;
      margin-top: 7px;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 2px;
    }

    #pol-season-scene {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 997;
      pointer-events: none;
      overflow: hidden;
    }

    #pol-season-scene .pol-scene-corner {
      position: absolute;
      font-size: clamp(34px, 6vw, 76px);
      opacity: .9;
      filter: drop-shadow(0 4px 5px #0002);
    }

    #pol-season-scene .pol-scene-left {
      left: 12px;
      top: 105px;
    }

    #pol-season-scene .pol-scene-right {
      right: 12px;
      top: 105px;
    }

    #pol-season-scene .pol-snow {
      position: absolute;
      top: -12vh;
      color: #fff;
      text-shadow: 0 1px 5px #7aa9c9;
      line-height: 1;
      opacity: .9;
      animation-name: polSnowFall;
      animation-timing-function: linear;
      animation-iteration-count: infinite;
    }

    @keyframes polSnowFall {
      0% {
        transform: translate3d(0, -10vh, 0) rotate(0deg);
      }

      100% {
        transform: translate3d(35px, 115vh, 0) rotate(360deg);
      }
    }

    #pol-holiday-countdown {
      position: fixed;
      left: 14px;
      bottom: 14px;
      z-index: 996;
      padding: 10px 14px;
      border-radius: 12px;
      background: #182b36;
      color: white;
      border: 1px solid #ffffff55;
      box-shadow: 0 5px 20px #0002;
      font-size: 12px;
      font-weight: 700;
    }

    #pol-season-admin-controls {
      margin: 0 0 22px;
      padding: 18px;
      border: 2px solid #e49a32;
      border-radius: 14px;
      background: #fff8eb;
      color: #302316;
    }

    #pol-season-admin-controls h3 {
      margin: 0 0 8px;
    }

    #pol-season-admin-controls p {
      margin: 0 0 12px;
    }

    #pol-season-admin-controls select,
    #pol-season-admin-controls button {
      min-height: 42px;
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid #c9a77d;
      margin: 4px 6px 4px 0;
      font: inherit;
    }

    #pol-season-admin-controls button {
      cursor: pointer;
      color: white;
      background: #5b3a23;
      border-color: #5b3a23;
      font-weight: 800;
    }

    .pol-season-product-tag {
      display: inline-block;
      margin: 8px 0;
      padding: 6px 10px;
      border-radius: 7px;
      background: #167747;
      color: white;
      font-weight: 900;
    }

    @media (max-width: 600px) {
      #pol-holiday-countdown {
        left: 8px;
        bottom: 8px;
        font-size: 11px;
      }

      #pol-season-scene .pol-scene-left {
        left: 3px;
      }

      #pol-season-scene .pol-scene-right {
        right: 3px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      #pol-season-scene .pol-snow {
        animation: none;
      }
    }
  `;

  document.head.appendChild(style);
}

/* ==========================================
   CRÉATION DES ÉLÉMENTS SAISONNIERS
========================================== */

function createSeasonalElements() {
  if (!$("pol-season-banner")) {
    const banner = document.createElement("div");
    banner.id = "pol-season-banner";
    document.body.prepend(banner);
  }

  if (!$("pol-season-scene")) {
    const scene = document.createElement("div");
    scene.id = "pol-season-scene";
    document.body.appendChild(scene);
  }

  if (!$("pol-holiday-countdown")) {
    const countdown = document.createElement("div");
    countdown.id = "pol-holiday-countdown";
    document.body.appendChild(countdown);
  }
}

/* ==========================================
   FLOCONS DE NOËL
========================================== */

function createChristmasSnow(scene) {
  const flakes = [];

  for (let i = 0; i < 36; i++) {
    const left = Math.random() * 100;
    const size = 10 + Math.random() * 15;
    const duration = 7 + Math.random() * 12;
    const delay = Math.random() * -18;

    flakes.push(`
      <span
        class="pol-snow"
        style="
          left:${left}%;
          font-size:${size}px;
          animation-duration:${duration}s;
          animation-delay:${delay}s;
        "
      >❄</span>
    `);
  }

  scene.innerHTML = flakes.join("") + `
    <span class="pol-scene-corner pol-scene-left">🎄</span>
    <span class="pol-scene-corner pol-scene-right">🎁</span>
  `;
}

/* ==========================================
   SÉLECTEUR DE SAISON DANS L'ADMIN
========================================== */

function renderSeasonAdminControls(area) {
  if (!area || !isAdmin()) return;

  const previous = $("pol-season-admin-controls");
  if (previous) previous.remove();

  const selected = seasonalTest || "auto";
  const controls = document.createElement("section");

  controls.id = "pol-season-admin-controls";

  controls.innerHTML = `
    <h3>🛠️ Tester les saisons du site</h3>

    <p>
      Choisis un événement pour prévisualiser son apparence,
      sa réduction et la livraison gratuite.
    </p>

    <select id="pol-season-choice" aria-label="Choisir une saison">

      <option value="auto" ${selected === "auto" ? "selected" : ""}>
        Automatique (dates réelles)
      </option>

      <option value="halloween" ${selected === "halloween" ? "selected" : ""}>
        🎃 Halloween
      </option>

      <option value="christmas" ${selected === "christmas" ? "selected" : ""}>
        🎄 Noël
      </option>

      <option value="easter" ${selected === "easter" ? "selected" : ""}>
        🐰 Pâques
      </option>

      <option value="none" ${selected === "none" ? "selected" : ""}>
        Désactiver les saisons
      </option>

    </select>

    <button type="button" id="pol-season-apply">
      APPLIQUER LE TEST
    </button>

    <p id="pol-season-test-status" role="status"></p>
  `;

  area.prepend(controls);

  $("pol-season-apply").addEventListener("click", () => {
    seasonalTest = $("pol-season-choice").value;

    applySeasonalEvent();
    updateHolidayCountdown();
    saveCart();

    $("pol-season-test-status").textContent =
      seasonalCurrentEvent
        ? `Aperçu actif : ${seasonalEvents[seasonalCurrentEvent].name} — réduction de 40 % et livraison gratuite.`
        : "Aucun événement actif. Les prix sont revenus au tarif normal.";
  });
}

/* ==========================================
   APPLICATION DE LA SAISON
========================================== */

function applySeasonalEvent() {
  const banner = $("pol-season-banner");
  const scene = $("pol-season-scene");

  if (!banner || !scene) return;

  const eventName = seasonalTest === "auto"
    ? getAutomaticSeason()
    : seasonalTest === "none"
      ? null
      : seasonalTest;

  seasonalCurrentEvent =
    eventName && seasonalEvents[eventName]
      ? eventName
      : null;

  document.documentElement.removeAttribute("data-pol-season");

  scene.innerHTML = "";

  document.querySelectorAll(".pol-season-product-tag")
    .forEach(tag => tag.remove());

  if (!seasonalCurrentEvent) {
    banner.style.display = "none";
    scene.style.display = "none";
    banner.removeAttribute("style");

    if (typeof renderCart === "function") {
      renderCart();
    }

    return;
  }

  const event = seasonalEvents[seasonalCurrentEvent];

  document.documentElement.dataset.polSeason = seasonalCurrentEvent;

  banner.style.display = "block";
  banner.style.background = event.background;
  banner.style.color = event.color;
  banner.style.setProperty("--pol-season-accent", event.accent);

  banner.innerHTML = `
    ${event.emoji} ${event.message} ${event.emoji}

    <span class="pol-season-subtitle">
      −40 % SUR TOUS LES ARTICLES · LIVRAISON GRATUITE
    </span>
  `;

  scene.style.display = "block";

  if (seasonalCurrentEvent === "halloween") {
    scene.innerHTML = `
      <span class="pol-scene-corner pol-scene-left">🕸️</span>
      <span class="pol-scene-corner pol-scene-right">🦇</span>
    `;

  } else if (seasonalCurrentEvent === "christmas") {
    createChristmasSnow(scene);

  } else if (seasonalCurrentEvent === "easter") {
    scene.innerHTML = `
      <span class="pol-scene-corner pol-scene-left">🌷</span>
      <span class="pol-scene-corner pol-scene-right">🐰</span>
    `;
  }

  document.querySelectorAll(".product-card").forEach(card => {
    const tag = document.createElement("div");

    tag.className = "pol-season-product-tag";
    tag.textContent = "−40 % OFFRE SAISONNIÈRE";

    card.appendChild(tag);
  });

  if (typeof renderCart === "function") {
    renderCart();
  }
}

/* ==========================================
   COMPTE À REBOURS
   JOURS - HEURES - MINUTES - SECONDES
   COMPTE JUSQU'AU DÉBUT DE LA PROMOTION
========================================== */

function updateHolidayCountdown() {
  const target = $("pol-holiday-countdown");
  if (!target) return;

  if (seasonalTest !== "auto" && seasonalCurrentEvent) {
    target.textContent =
      `Mode test : ${seasonalEvents[seasonalCurrentEvent].name}`;
    return;
  }

  const activeEvent = getAutomaticSeason();

  if (activeEvent) {
    target.textContent =
      `${seasonalEvents[activeEvent].emoji} ${seasonalEvents[activeEvent].name} : PROMOTION EN COURS !`;
    return;
  }

  const next = getNextHoliday();

  if (!next) {
    target.textContent = "Prochain événement à venir";
    return;
  }

  const difference = Math.max(
    0,
    next.date.getTime() - Date.now()
  );

  const days = Math.floor(difference / 86400000);

  const hours = Math.floor(
    (difference % 86400000) / 3600000
  );

  const minutes = Math.floor(
    (difference % 3600000) / 60000
  );

  const seconds = Math.floor(
    (difference % 60000) / 1000
  );

  target.textContent =
    `${seasonalEvents[next.key].emoji} ${seasonalEvents[next.key].name} : ` +
    `${days}j ${hours}h ${minutes}m ${seconds}s`;
}

/* ==========================================
   DÉMARRAGE DU SYSTÈME
========================================== */

function startPOLBuyEvents() {
  installSeasonalStyles();
  createSeasonalElements();

  applySeasonalEvent();
  updateHolidayCountdown();

  saveCart();

  setInterval(() => {
    updateHolidayCountdown();

    const currentAutomaticSeason = getAutomaticSeason();

    if (
      seasonalTest === "auto" &&
      currentAutomaticSeason !== seasonalCurrentEvent
    ) {
      applySeasonalEvent();
      saveCart();
    }
  }, 1000);
}

/* ==========================================
   AJOUT DU SÉLECTEUR DANS L'ADMIN
========================================== */

const polOriginalRenderAdmin = renderAdmin;

renderAdmin = async function () {
  await polOriginalRenderAdmin();

  const area = $("admin-content");

  if (area && isAdmin()) {
    renderSeasonAdminControls(area);
  }
};

/* OUVERTURE DU PANNEAU ADMIN */

document.addEventListener("click", event => {
  if (event.target.closest("#admin-open")) {
    setTimeout(() => {
      const area = $("admin-content");

      if (area && isAdmin()) {
        renderSeasonAdminControls(area);
      }
    }, 150);
  }
});

/* LANCEMENT FINAL */

startPOLBuyEvents();

/* =====================================================
   POL BUY — SYSTÈME COMPLET DE CODES PROMO
   À COLLER À LA FIN DE APP.JS
===================================================== */

let polAppliedPromo = null;

/* ---------- CALCULS ---------- */

function polDiscountRate() {
  const seasonal = getSeasonalDiscount();
  const promo = polAppliedPromo
    ? Number(polAppliedPromo.discountPercent || 0) / 100
    : 0;

  // On applique la meilleure réduction, sans cumul.
  return Math.max(seasonal, promo);
}

getDiscountedSubtotal = function () {
  return Number(
    (cartSubtotal() * (1 - polDiscountRate())).toFixed(2)
  );
};

shippingCost = function () {
  if (!cart.length) return 0;

  if (
    seasonalCurrentEvent ||
    polAppliedPromo?.freeShipping ||
    cartSubtotal() >= FREE_SHIPPING_FROM
  ) {
    return 0;
  }

  return SHIPPING_PRICE;
};

cartTotal = function () {
  return Number(
    (getDiscountedSubtotal() + shippingCost()).toFixed(2)
  );
};

/* ---------- RECHERCHE ET VALIDATION ---------- */

async function polFindPromo(code) {
  const snap = await getDocs(
    query(
      collection(db, "promoCodes"),
      where("code", "==", code.toUpperCase())
    )
  );

  if (snap.empty) return null;

  const found = snap.docs[0];

  return {
    id: found.id,
    ...found.data()
  };
}

function polPromoError(promo) {
  if (!promo) return "Ce code promo n'existe pas.";

  if (!promo.active) return "Ce code promo est désactivé.";

  if (
    promo.expiresAt &&
    new Date(promo.expiresAt + "T23:59:59") < new Date()
  ) {
    return "Ce code promo est expiré.";
  }

  const max = Number(promo.maxUses || 0);
  const used = Number(promo.usageCount || 0);

  if (max > 0 && used >= max) {
    return "Ce code promo a atteint sa limite d'utilisations.";
  }

  return null;
}

/* ---------- APPLIQUER UN CODE ---------- */

async function polApplyPromo() {
  const input = $("pol-promo-input");
  const message = $("pol-promo-message");

  if (!input || !message) return;

  const code = input.value.trim().toUpperCase();

  if (!code) {
    message.textContent = "Entre un code promo.";
    return;
  }

  try {
    const promo = await polFindPromo(code);
    const error = polPromoError(promo);

    if (error) {
      polAppliedPromo = null;
      message.textContent = error;
      renderCart();
      return;
    }

    polAppliedPromo = promo;

    message.textContent =
      "Code appliqué avec succès ! " +
      (promo.discountPercent
        ? "-" + promo.discountPercent + "%"
        : "") +
      (promo.freeShipping ? " + Livraison gratuite" : "");

    renderCart();

  } catch (error) {
    console.error(error);
    message.textContent = "Erreur lors de la vérification du code.";
  }
}

function polRemovePromo() {
  polAppliedPromo = null;
  renderCart();
}

/* ---------- AFFICHAGE DU PANIER ---------- */

renderCart = function () {
  const container = $("cart-items");
  if (!container) return;

  if (!cart.length) {
    polAppliedPromo = null;

    container.innerHTML = "<p>Ton panier est vide.</p>";
    $("cart-total").innerHTML = "";
    $("checkout-area").innerHTML = "";
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="cart-line">
      <div>
        <strong>${escapeHTML(item.name)}</strong><br>
        <small>
          ${escapeHTML(item.color)}
          · Taille ${escapeHTML(item.size)}
          · Qté ${Number(item.quantity)}
        </small><br>
        <strong>${money(item.price * item.quantity)}</strong>
      </div>

      <button class="small-btn" data-remove="${escapeHTML(item.key)}">
        Retirer
      </button>
    </div>
  `).join("");

  container.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      cart = cart.filter(item => item.key !== button.dataset.remove);
      saveCart();
    });
  });

  const subtotal = Number(cartSubtotal().toFixed(2));
  const rate = polDiscountRate();
  const discount = Number((subtotal * rate).toFixed(2));
  const discountedSubtotal = getDiscountedSubtotal();
  const shipping = shippingCost();
  const total = cartTotal();

  $("cart-total").innerHTML = `
    <p>Sous-total : <strong>${money(subtotal)}</strong></p>

    ${discount > 0 ? `
      <p style="color:#16834a">
        Réduction (${Math.round(rate * 100)} %) :
        <strong>−${money(discount)}</strong>
      </p>
    ` : ""}

    ${polAppliedPromo ? `
      <p style="color:#16834a">
        Code utilisé : <strong>${escapeHTML(polAppliedPromo.code)}</strong>
      </p>
      <button class="small-btn" id="pol-remove-promo">
        Retirer le code
      </button>
    ` : ""}

    <p>
      Livraison :
      <strong>${shipping === 0 ? "GRATUITE" : money(shipping)}</strong>
    </p>

    <p>
      Sous-total après réduction :
      <strong>${money(discountedSubtotal)}</strong>
    </p>

    <h3>TOTAL : ${money(total)}</h3>
  `;

  $("pol-remove-promo")?.addEventListener("click", polRemovePromo);

  $("checkout-area").innerHTML = `
    <div class="notice">
      La commande reste en attente jusqu'à vérification réelle du paiement.
    </div>

    <section class="account-section">
      <h3>🎁 Code promo</h3>

      <input
        id="pol-promo-input"
        class="form-field"
        placeholder="Entre ton code promo"
        maxlength="40"
      >

      <button class="primary-btn" id="pol-apply-promo">
        APPLIQUER LE CODE
      </button>

      <p id="pol-promo-message" role="status">
        ${polAppliedPromo
          ? "Code " + escapeHTML(polAppliedPromo.code) + " appliqué."
          : ""}
      </p>
    </section>

    <label class="form-label">Adresse de livraison</label>

    <textarea
      id="delivery-address"
      class="form-field"
      placeholder="Nom, rue, code postal, ville, pays"
    ></textarea>

    <label class="form-label">Téléphone (facultatif)</label>
    <input id="delivery-phone" class="form-field">

    <a
      class="primary-btn"
      style="display:block;text-align:center;text-decoration:none"
      href="${PAYPAL_BASE}/${total.toFixed(2)}"
      target="_blank"
      rel="noopener"
    >
      PAYER ${money(total)} AVEC PAYPAL
    </a>

    <button class="primary-btn" id="place-order">
      ENREGISTRER MA COMMANDE
    </button>
  `;

  $("pol-apply-promo").addEventListener("click", polApplyPromo);

  $("pol-promo-input").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      polApplyPromo();
    }
  });

  $("place-order").addEventListener("click", placeOrder);
};

/* ---------- ENREGISTRER UNE COMMANDE ---------- */

placeOrder = async function () {
  if (!currentUser) {
    alert("Connecte-toi avant de commander.");
    openAccount();
    return;
  }

  if (!cart.length) {
    return alert("Ton panier est vide.");
  }

  const address = $("delivery-address").value.trim();
  const phone = $("delivery-phone").value.trim();

  if (!address) {
    return alert("Indique ton adresse de livraison.");
  }

  let promo = null;

  try {
    // Vérification finale du code avant la commande.
    if (polAppliedPromo) {
      promo = await polFindPromo(polAppliedPromo.code);

      const error = polPromoError(promo);

      if (error) {
        polAppliedPromo = null;
        renderCart();
        return alert(error);
      }
    }

    const subtotal = Number(cartSubtotal().toFixed(2));

    const seasonalRate = getSeasonalDiscount();
    const promoRate = promo
      ? Number(promo.discountPercent || 0) / 100
      : 0;

    const discountRate = Math.max(seasonalRate, promoRate);

    const discount = Number(
      (subtotal * discountRate).toFixed(2)
    );

    const freeShipping =
      Boolean(seasonalCurrentEvent) ||
      Boolean(promo?.freeShipping) ||
      subtotal >= FREE_SHIPPING_FROM;

    const shipping = cart.length && !freeShipping
      ? SHIPPING_PRICE
      : 0;

    const total = Number(
      (subtotal - discount + shipping).toFixed(2)
    );

    const order = {
      userId: currentUser.uid,
      customerName: currentUser.displayName || currentUser.email,
      customerEmail: currentUser.email,
      address,
      phone,

      items: cart.map(item => ({ ...item })),

      subtotal,
      discount,
      discountRate,
      seasonalEvent: seasonalCurrentEvent || "",

      promoCode: promo?.code || "",
      promoCodeId: promo?.id || "",

      shipping,
      total,

      paymentMethod: "PayPal",
      paymentVerified: false,
      status: "En attente de vérification du paiement",

      carrier: "",
      trackingNumber: "",
      trackingStatus: "",
      trackingLocation: "",
      estimatedDelivery: "",

      createdAt: serverTimestamp()
    };

    // Enregistrement réel de la commande.
    const result = await addDoc(
      collection(db, "orders"),
      order
    );

    // Le compteur augmente UNIQUEMENT après addDoc réussi.
    if (promo) {
      const newUsageCount = Number(promo.usageCount || 0) + 1;

      await updateDoc(doc(db, "promoCodes", promo.id), {
        usageCount: newUsageCount
      });
    }

    cart = [];
    polAppliedPromo = null;

    saveCart();
    closeOverlay("cart-overlay");

    alert(
      "Commande enregistrée : " + result.id +
      "\nTotal : " + money(total) +
      "\nLe paiement reste à vérifier manuellement."
    );

    openAccount();

  } catch (error) {
    console.error("Erreur commande :", error);
    alert("Erreur lors de l'enregistrement : " + error.message);
  }
};

/* =====================================================
   ADMIN — GESTION DES CODES PROMO
===================================================== */

async function polRenderPromoAdmin() {
  if (!isAdmin()) return;

  const area = $("admin-content");
  if (!area) return;

  const old = $("pol-promo-admin");
  if (old) old.remove();

  const section = document.createElement("section");
  section.id = "pol-promo-admin";
  section.className = "account-section";

  section.innerHTML = `
    <h2>🎁 Gestion des codes promo</h2>

    <h3>Créer un nouveau code</h3>

    <label class="form-label">Nom du code</label>
    <input
      id="pol-new-code"
      class="form-field"
      placeholder="Ex : BIENVENUE10"
      maxlength="40"
    >

    <label class="form-label">Réduction</label>
    <select id="pol-new-discount" class="form-field">
      <option value="0">Aucune réduction</option>
      ${[10,20,30,40,50,60,70,80,90].map(n =>
        `<option value="${n}">-${n}%</option>`
      ).join("")}
    </select>

    <label class="form-label">Livraison gratuite</label>
    <select id="pol-new-shipping" class="form-field">
      <option value="false">Non</option>
      <option value="true">Oui</option>
    </select>

    <label class="form-label">Nombre maximum d'utilisations</label>
    <input
      id="pol-new-limit"
      class="form-field"
      type="number"
      min="0"
      value="100"
    >

    <small>Mettre 0 pour un nombre illimité.</small>

    <label class="form-label">Date d'expiration (facultative)</label>
    <input
      id="pol-new-expiration"
      class="form-field"
      type="date"
    >

    <button class="primary-btn" id="pol-create-code">
      ENREGISTRER LE CODE
    </button>

    <hr>

    <h3>Mes codes promo</h3>
    <div id="pol-promo-list">Chargement...</div>
  `;

  area.appendChild(section);

  $("pol-create-code").addEventListener("click", polCreatePromo);

  await polLoadPromoList();
}

/* ---------- CRÉER UN CODE ---------- */

async function polCreatePromo() {
  if (!isAdmin()) return alert("Accès refusé.");

  const code = $("pol-new-code").value.trim().toUpperCase();
  const discountPercent = Number($("pol-new-discount").value);
  const freeShipping = $("pol-new-shipping").value === "true";
  const maxUses = Number($("pol-new-limit").value);
  const expiresAt = $("pol-new-expiration").value;

  if (!code) {
    return alert("Entre un nom de code promo.");
  }

  if (!/^[A-Z0-9_-]+$/.test(code)) {
    return alert("Utilise uniquement des lettres, chiffres, - ou _.");
  }

  if (
    ![0,10,20,30,40,50,60,70,80,90].includes(discountPercent)
  ) {
    return alert("Pourcentage invalide.");
  }

  if (!Number.isInteger(maxUses) || maxUses < 0) {
    return alert("Nombre maximum invalide.");
  }

  try {
    const existing = await polFindPromo(code);

    if (existing) {
      return alert("Ce code existe déjà.");
    }

    await addDoc(collection(db, "promoCodes"), {
      code,
      discountPercent,
      freeShipping,
      maxUses,
      usageCount: 0,
      expiresAt,
      active: true,
      createdAt: serverTimestamp()
    });

    alert("Code promo créé avec succès !");

    $("pol-new-code").value = "";
    $("pol-new-expiration").value = "";

    await polLoadPromoList();

  } catch (error) {
    console.error(error);
    alert("Erreur : " + error.message);
  }
}

/* ---------- AFFICHER LES CODES ---------- */

async function polLoadPromoList() {
  if (!isAdmin()) return;

  const target = $("pol-promo-list");
  if (!target) return;

  target.innerHTML = "Chargement...";

  try {
    const snap = await getDocs(collection(db, "promoCodes"));

    if (snap.empty) {
      target.innerHTML = "<p>Aucun code promo créé.</p>";
      return;
    }

    const promos = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.code.localeCompare(b.code));

    target.innerHTML = promos.map(promo => `
      <article class="admin-order" style="display:block;margin:12px 0">

        <h3>${escapeHTML(promo.code)}</h3>

        <p>Réduction :
          <strong>${Number(promo.discountPercent || 0)}%</strong>
        </p>

        <p>Livraison gratuite :
          <strong>${promo.freeShipping ? "Oui" : "Non"}</strong>
        </p>

        <p>Utilisations :
          <strong>
            ${Number(promo.usageCount || 0)}
            /
            ${Number(promo.maxUses || 0) === 0
              ? "Illimité"
              : Number(promo.maxUses)}
          </strong>
        </p>

        <p>Expiration :
          ${escapeHTML(promo.expiresAt || "Aucune")}
        </p>

        <p>Statut :
          <strong>${promo.active ? "Actif" : "Inactif"}</strong>
        </p>

        <button
          class="primary-btn"
          data-promo-edit="${escapeHTML(promo.id)}"
        >
          MODIFIER
        </button>

        <button
          class="primary-btn"
          data-promo-toggle="${escapeHTML(promo.id)}"
        >
          ${promo.active ? "DÉSACTIVER" : "ACTIVER"}
        </button>

        <button
          class="primary-btn"
          style="background:#c62828;color:white"
          data-promo-delete="${escapeHTML(promo.id)}"
        >
          SUPPRIMER
        </button>

      </article>
    `).join("");

    target.querySelectorAll("[data-promo-toggle]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!isAdmin()) return;

        const promo = promos.find(p => p.id === button.dataset.promoToggle);
        if (!promo) return;

        try {
          await updateDoc(doc(db, "promoCodes", promo.id), {
            active: !promo.active
          });

          await polLoadPromoList();

        } catch (error) {
          alert(error.message);
        }
      });
    });

    target.querySelectorAll("[data-promo-delete]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!isAdmin()) return;

        const id = button.dataset.promoDelete;

        if (!confirm("Supprimer définitivement ce code promo ?")) return;

        try {
          await deleteDoc(doc(db, "promoCodes", id));
          await polLoadPromoList();

        } catch (error) {
          alert(error.message);
        }
      });
    });

    target.querySelectorAll("[data-promo-edit]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!isAdmin()) return;

        const promo = promos.find(p => p.id === button.dataset.promoEdit);
        if (!promo) return;

        const discount = prompt(
          "Pourcentage de réduction (0, 10, 20 ... 90)",
          String(promo.discountPercent || 0)
        );

        if (discount === null) return;

        const free = confirm(
          "Activer la livraison gratuite ?"
        );

        const limit = prompt(
          "Nombre maximum d'utilisations (0 = illimité)",
          String(promo.maxUses || 0)
        );

        if (limit === null) return;

        const expiration = prompt(
          "Date d'expiration (AAAA-MM-JJ, vide = aucune)",
          promo.expiresAt || ""
        );

        if (expiration === null) return;

        const rate = Number(discount);
        const max = Number(limit);

        if (
          ![0,10,20,30,40,50,60,70,80,90].includes(rate) ||
          !Number.isInteger(max) ||
          max < 0
        ) {
          return alert("Valeurs invalides.");
        }

        try {
          await updateDoc(doc(db, "promoCodes", promo.id), {
            discountPercent: rate,
            freeShipping: free,
            maxUses: max,
            expiresAt: expiration.trim()
          });

          alert("Code promo modifié !");
          await polLoadPromoList();

        } catch (error) {
          alert(error.message);
        }
      });
    });

  } catch (error) {
    console.error(error);
    target.textContent = "Erreur : " + error.message;
  }
}

/* ---------- AJOUT À L'ADMIN EXISTANT ---------- */

// On conserve le panneau de commandes et le sélecteur saisonnier.
const polPreviousAdminRender = renderAdmin;

renderAdmin = async function () {
  await polPreviousAdminRender();

  if (isAdmin()) {
    await polRenderPromoAdmin();
  }
};

console.log("POL BUY : système de codes promo chargé.");
