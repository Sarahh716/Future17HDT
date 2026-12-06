import type { ClimateSoil } from './geo';
import type { LayerId } from './recommender';

export type Evidence = 'company_reported' | 'published_research' | 'field_validated' | 'hypothesis' | 'data_gap';
export interface Layer { id: string; name_pt: string; name_en: string; sort: number }
export interface Species {
	id: string; common_name_pt: string; scientific_name: string | null; layer_id: string;
	is_panc: number; grown_by_hdt: number; light_pt: string | null; water_need: 'low' | 'medium' | 'high' | 'unknown';
	light_en: string | null; soil_pt: string | null; soil_en: string | null;
	opt_temp_min: number | null; opt_temp_max: number | null;
	opt_rain_min: number | null; opt_rain_max: number | null;
	soil_ph_min: number | null; soil_ph_max: number | null;
	drainage_requirement: string | null;
	intercrop_notes: string | null; companion_notes: string | null; trees_notes: string | null;
	harvest_notes_en?: string | null; yield_notes_en?: string | null; notes_en?: string | null; harvest_notes_pt: string | null; yield_notes: string | null; pathogens_notes: string | null;
	layout_notes: string | null; evidence_status: Evidence; notes: string | null; source_id?: string | null;
}
export interface Relation { species_a_id: string; species_b_label: string; relation_type: 'intercrop' | 'companion' | 'plant_under' }
export interface Rule {
	id: string; message_en?: string | null; scenario: 'any' | 'el_nino' | 'la_nina'; condition: { water_access?: string[]; canopy?: string[] };
	species_id: string | null; action: 'avoid' | 'conditional' | 'prefer' | 'practice'; message_pt: string; evidence_status: Evidence;
}
export interface Source { id: string; title: string; limitations: string | null }
export interface SurveyMatch { species_id: string; scientific_name: string; n_records: number; n_municipalities: number; origin: string; use: string }
export interface SurveyCandidate { scientific_name: string; common_name: string; family: string; growth_habit: string; origin: string; use: string; n_records: number; n_municipalities: number }
export interface Seed {
	layers: Layer[]; species: Species[]; relations: Relation[]; rules: Rule[]; sources: Source[];
	survey_matches: SurveyMatch[]; survey_candidates: SurveyCandidate[];
}
export interface Plot { id: string; site_id: string; guild_id?: string; name: string; updated_at: string }
export interface Obs {
	id: string; plot_id: string; species_id: string | null; observed_on: string; kind: string; quantity: number | null; unit: string | null;
	severity: number | null; note: string | null; photo_blob: Blob | null; user_role: string | null; device_id: string; created_at: string; updated_at: string; synced: 0 | 1;
}
export interface PlanInput { scenario: 'normal' | 'el_nino' | 'la_nina'; water: string; canopy: string }
export interface GuildNote { id: string; created_at: string; text: string }
export type GuildRatingValue = 1 | 2 | 3 | 4 | 5;
export interface GuildRating { id: string; created_at: string; value: GuildRatingValue }
export interface SavedGuild {
	id: string;
	name: string;
	locationName: string;
	climate: ClimateSoil;
	preferPancs: boolean;
	selectedPlantId: string;
	mode: '5' | '4' | '3' | 'custom';
	activeLayers: LayerId[];
	slots: Record<LayerId, string | null>;
	notes: GuildNote[];
	ratings?: GuildRating[];
	created_at: string;
	updated_at: string;
}
