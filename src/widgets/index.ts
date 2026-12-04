// Every component that can be used as a tag in MDX content.
// To add one: create src/widgets/<Name>.tsx exporting `<Name>`, then add it here.
// (scripts/build-content.mjs checks MDX tags against the PascalCase file names in this folder.)
import { Aramkor } from './Aramkor';
import { Atalakitas } from './Atalakitas';
import { Besorolo } from './Besorolo';
import { BezierGorbe } from './BezierGorbe';
import { Definicio } from './Definicio';
import { DiofantikusRacs } from './DiofantikusRacs';
import { Egyesito } from './Egyesito';
import { EkvivalenciaTeszt } from './EkvivalenciaTeszt';
import { ElsorenduVizsgalo } from './ElsorenduVizsgalo';
import { EuklideszAlgoritmus } from './EuklideszAlgoritmus';
import { EuklideszKitolto } from './EuklideszKitolto';
import { EuklideszTeglalap } from './EuklideszTeglalap';
import { Feladat } from './Feladat';
import { Figyelem } from './Figyelem';
import { FoJel } from './FoJel';
import { FormulaMuhely } from './FormulaMuhely';
import { FormulaValasz } from './FormulaValasz';
import { FuggvenyTranszformacio } from './FuggvenyTranszformacio';
import { Gyakorlo } from './Gyakorlo';
import { HalmazKalkulator } from './HalmazKalkulator';
import { HermiteIv } from './HermiteIv';
import { ImplikacioDiagram } from './ImplikacioDiagram';
import { IndukcioDomino } from './IndukcioDomino';
import { IndukcioEllenorzo } from './IndukcioEllenorzo';
import { Kartya } from './Kartya';
import { KielegithetosegAbra } from './KielegithetosegAbra';
import { KisVilag } from './KisVilag';
import { KomplexMuveletek } from './KomplexMuveletek';
import { KomplexSik } from './KomplexSik';
import { KovetkezmenyEllenorzo } from './KovetkezmenyEllenorzo';
import { KvantorBejaro } from './KvantorBejaro';
import { KvantorJatszoter } from './KvantorJatszoter';
import { Kviz } from './Kviz';
import { Lecke } from './Lecke';
import { Lekepezes } from './Lekepezes';
import { Lepes } from './Lepes';
import { Lepesek } from './Lepesek';
import { LinearisKongruencia } from './LinearisKongruencia';
import { LogikaTerkep } from './LogikaTerkep';
import { MaradekOra } from './MaradekOra';
import { MaradekosOsztas } from './MaradekosOsztas';
import { MatekGyakorlo } from './MatekGyakorlo';
import { Megjegyzes } from './Megjegyzes';
import { Megoldas } from './Megoldas';
import { ModellKereso } from './ModellKereso';
import { ModularisHatvany } from './ModularisHatvany';
import { NormalformaTabla } from './NormalformaTabla';
import { Osszefoglalo } from './Osszefoglalo';
import { ParameteresGorbe } from './ParameteresGorbe';
import { ParKijelolo } from './ParKijelolo';
import { Pelda } from './Pelda';
import { PolinomIllesztes } from './PolinomIllesztes';
import { PolinomVizsgalo } from './PolinomVizsgalo';
import { PontRako } from './PontRako';
import { Primtenyezok } from './Primtenyezok';
import { RelacioFelfedezo } from './RelacioFelfedezo';
import { Reszleges } from './Reszleges';
import { RezolucioMuhely } from './RezolucioMuhely';
import { SzabadKotott } from './SzabadKotott';
import { SzamValasz } from './SzamValasz';
import { TablaEpito } from './TablaEpito';
import { TablaKitolto } from './TablaKitolto';
import { TermFa } from './TermFa';
import { Tetel } from './Tetel';
import { Tipp } from './Tipp';
import { Valasztas } from './Valasztas';
import { VegyesSzorzat } from './VegyesSzorzat';
import { VektorLabor } from './VektorLabor';
import { VennDiagram } from './VennDiagram';
import { VennSzinezo } from './VennSzinezo';
import { VilagKerdes } from './VilagKerdes';
import { Vilagok } from './Vilagok';
import { Zarojelezo } from './Zarojelezo';

export const mdxComponents = {
  Aramkor,
  Atalakitas,
  Besorolo,
  BezierGorbe,
  Definicio,
  DiofantikusRacs,
  Egyesito,
  EkvivalenciaTeszt,
  ElsorenduVizsgalo,
  EuklideszAlgoritmus,
  EuklideszKitolto,
  EuklideszTeglalap,
  Feladat,
  Figyelem,
  FoJel,
  FormulaMuhely,
  FormulaValasz,
  FuggvenyTranszformacio,
  Gyakorlo,
  HalmazKalkulator,
  HermiteIv,
  ImplikacioDiagram,
  IndukcioDomino,
  IndukcioEllenorzo,
  Kartya,
  KielegithetosegAbra,
  KisVilag,
  KomplexMuveletek,
  KomplexSik,
  KovetkezmenyEllenorzo,
  KvantorBejaro,
  KvantorJatszoter,
  Kviz,
  Lecke,
  Lekepezes,
  Lepes,
  Lepesek,
  LinearisKongruencia,
  LogikaTerkep,
  MaradekOra,
  MaradekosOsztas,
  MatekGyakorlo,
  Megjegyzes,
  Megoldas,
  ModellKereso,
  ModularisHatvany,
  NormalformaTabla,
  Osszefoglalo,
  ParameteresGorbe,
  ParKijelolo,
  Pelda,
  PolinomIllesztes,
  PolinomVizsgalo,
  PontRako,
  Primtenyezok,
  RelacioFelfedezo,
  Reszleges,
  RezolucioMuhely,
  SzabadKotott,
  SzamValasz,
  TablaEpito,
  TablaKitolto,
  TermFa,
  Tetel,
  Tipp,
  Valasztas,
  VegyesSzorzat,
  VektorLabor,
  VennDiagram,
  VennSzinezo,
  VilagKerdes,
  Vilagok,
  Zarojelezo,
};
