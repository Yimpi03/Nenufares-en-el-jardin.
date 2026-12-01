import { useModuleText } from "../../commerce/useModuleText";
import {ArrowUpRight, ArrowDown, Sprout, Fish} from 'lucide-react';
import './Hero.css';
export default function Hero(){
  const text = useModuleText("Inicio");
return <>
 <section className="atelier-hero" aria-labelledby="hero-title">
  <div className="atelier-hero-copy"><span className="atelier-eyebrow"><span/> {text("0")} </span><h1 id="hero-title">{text("1")} <br/>{text("2")}  <em>{text("3")} </em></h1><p>{text("4")} </p><div className="atelier-hero-actions"><a className="atelier-primary" href="#productos">{text("5")}  <ArrowUpRight size={19}/></a><a className="atelier-text-link" href="#eventos">{text("6")}  <ArrowUpRight size={17}/></a></div><div className="atelier-hero-footnote"><span className="atelier-line"/><span>{text("7")} <br/>{text("8")} </span></div></div>
  <div className="atelier-hero-art"><div className="atelier-photo-frame"><img src="/images/catalogo/nenufar.jpg" alt="Nenúfar en flor sobre un estanque, fotografía ilustrativa" fetchPriority="high"/><span className="atelier-photo-caption">{text("9")} </span><span className="atelier-photo-number">{text("10")} </span></div><div className="atelier-floating-note"><Sprout size={25} strokeWidth={1.2}/><span>{text("11")} <br/><em>{text("12")} </em></span></div><a className="atelier-koi-note" href="#productos"><img src="/images/catalogo/koi.jpg" alt="Peces koi, imagen ilustrativa"/><span>{text("13")} <small>{text("14")} </small></span><ArrowUpRight size={20}/></a></div>
  <a className="atelier-scroll" href="#productos"><ArrowDown size={16}/> {text("15")} </a>
 </section>
 <div className="atelier-collection-strip" aria-label="Nuestra selección"><span><Sprout size={18}/> {text("16")} </span><span className="atelier-strip-dot" aria-hidden="true">✦</span><span><Fish size={18}/> {text("17")} </span><span className="atelier-strip-dot" aria-hidden="true">✦</span><span>{text("18")} </span><span className="atelier-strip-dot" aria-hidden="true">✦</span><span>{text("19")} </span></div>
 </>;}
