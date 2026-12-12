// src/components/EntityInspectorCard.tsx
// STG-5 Synchronized Entity Inspector
// Displays unified SemanticId, Cartesian & Polar projections, distinct angular measures,
// Plane 1/2 provenance, and hidden semantic layer visibility indicators.

import React from 'react';
import {
  Crosshair,
  Eye,
  EyeOff,
  Compass,
  Grid3x3,
  Layers,
  X,
  Link2,
} from 'lucide-react';
import {
  SemanticEntityProjection,
  SemanticInteractionState,
} from '../engines/viewport/semanticIdentity';
import { SemanticLayerGroupKey } from '../engines/viewport/semanticLayers';
import { PlaneId } from '../engines/research/types';

interface EntityInspectorCardProps {
  projection: SemanticEntityProjection | null;
  interaction: SemanticInteractionState;
  activePlane: PlaneId;
  onClearSelection: () => void;
  onEnableLayer?: (group: SemanticLayerGroupKey) => void;
  onSwitchPlane?: (planeId: PlaneId) => void;
}

const LAYER_GROUP_LABELS: Record<SemanticLayerGroupKey, string> = {
  BASIC_GEOMETRY: 'Базовая геометрия',
  CONSTRUCTION_GEOMETRY: 'Построения',
  COORDINATE_SYSTEM: 'Координатная система',
  ANGULAR_ANALYTICS: 'Угловая аналитика',
  ANNOTATIONS: 'Аннотации',
};

export const EntityInspectorCard: React.FC<EntityInspectorCardProps> = ({
  projection,
  interaction,
  activePlane,
  onClearSelection,
  onEnableLayer,
  onSwitchPlane,
}) => {
  if (!projection) {
    return (
      <div
        id="entityInspectorEmpty"
        className="bg-white/90 rounded-xl border border-dashed border-slate-300 px-4 py-3 flex items-center justify-between gap-3 text-xs text-slate-500"
      >
        <div className="flex items-center gap-2.5">
          <Crosshair className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Выберите вершину, сторону, дугу или элемент в таблице / RelationMap для синхронного инспектирования в декартовой и полярной проекциях.
          </span>
        </div>
      </div>
    );
  }

  const isSelected = interaction.selection.selectedId === projection.semanticId;
  const isHoveredOnly = !isSelected && interaction.hover.hoveredId === projection.semanticId;
  const { visibility } = projection;

  return (
    <div
      id="entityInspectorCard"
      data-semantic-id={projection.semanticId}
      className={`rounded-xl border shadow-xs p-4 flex flex-col gap-3 transition-all ${
        isSelected
          ? 'bg-white border-indigo-300 ring-1 ring-indigo-200'
          : 'bg-slate-50/90 border-slate-200'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900">{projection.title}</span>
            <span
              id="inspectorSemanticIdBadge"
              className="px-2 py-0.5 rounded bg-slate-900 text-indigo-200 font-mono text-[10px] font-semibold"
              title="Устойчивый семантический идентификатор (SemanticId)"
            >
              {projection.semanticId}
            </span>
            {projection.portableId && (
              <span
                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-mono text-[10px]"
                title="Портативный идентификатор PGS"
              >
                {projection.portableId}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-500">{projection.subtitle}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
              isSelected
                ? 'bg-indigo-600 text-white border-indigo-600'
                : isHoveredOnly
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {isSelected ? 'SELECTED' : isHoveredOnly ? 'HOVER' : 'FOCUS'}
          </span>

          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
              projection.planeScope === 'PLANE_2'
                ? 'bg-purple-50 text-purple-800 border-purple-200'
                : projection.planeScope === 'SHARED'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-sky-50 text-sky-800 border-sky-200'
            }`}
          >
            {projection.planeScope}
          </span>

          {isSelected && (
            <button
              id="inspectorClearBtn"
              type="button"
              onClick={onClearSelection}
              title="Снять выделение"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Visibility / Layer Warning Banner (STG-5 Section 6 & 7) */}
      {visibility.hiddenByLayer && (
        <div
          id="inspectorHiddenLayerBanner"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900"
        >
          <div className="flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Скрыто на холсте:</strong> слой «{LAYER_GROUP_LABELS[visibility.layerGroup]}» отключён. Сущность и выбор сохранены.
            </span>
          </div>
          {onEnableLayer && (
            <button
              id="inspectorShowLayerBtn"
              type="button"
              onClick={() => onEnableLayer(visibility.layerGroup)}
              className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>Показать слой</span>
            </button>
          )}
        </div>
      )}

      {visibility.wrongPlane && projection.planeScope !== 'SHARED' && (
        <div
          id="inspectorWrongPlaneBanner"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-900"
        >
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600 shrink-0" />
            <span>
              Объект принадлежит <strong>{projection.planeScope}</strong> (сейчас активна <strong>{activePlane}</strong>). Идентичность изолирована.
            </span>
          </div>
          {onSwitchPlane && (
            <button
              type="button"
              onClick={() => onSwitchPlane(projection.planeScope as PlaneId)}
              className="px-2.5 py-1 rounded-md bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition cursor-pointer"
            >
              Перейти в {projection.planeScope}
            </button>
          )}
        </div>
      )}

      {/* Mathematical Projections Grid: Cartesian | Polar | Angles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        {/* 1. Cartesian Projection */}
        {projection.cartesian && (
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Grid3x3 className="w-3.5 h-3.5 text-slate-500" />
              <span>Декартова проекция</span>
            </div>
            <div className="font-mono text-slate-800 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">X:</span>
                <strong>{projection.cartesian.xMm.toFixed(1)} мм</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Y:</span>
                <strong>{projection.cartesian.yMm.toFixed(1)} мм</strong>
              </div>
              <div className="text-[10px] text-slate-400">
                ({projection.cartesian.xModel.toFixed(1)}, {projection.cartesian.yModel.toFixed(1)} px)
              </div>
            </div>
          </div>
        )}

        {/* 2. Polar Projection */}
        {projection.polar && (
          <div className="p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-200/80 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              <Compass className="w-3.5 h-3.5 text-indigo-600" />
              <span>Полярная проекция (от O)</span>
            </div>
            <div className="font-mono text-indigo-950 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-indigo-700/80">r = |OP|:</span>
                <strong>{projection.polar.distanceFromCenterMm.toFixed(1)} мм</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-indigo-700/80">θ (напр.):</span>
                <strong>
                  {projection.polar.polarDirectionDeg.toFixed(1)}° ({projection.polar.polarDirectionRad.toFixed(2)} рад)
                </strong>
              </div>
              {projection.polar.u !== undefined && (
                <div className="flex justify-between text-[10px] text-indigo-700/70">
                  <span>параметр u:</span>
                  <span>{projection.polar.u.toFixed(4)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. Distinct Angular Measures (Never Conflated!) */}
        {(projection.angles || projection.metric) && (
          <div className="p-2.5 rounded-lg bg-emerald-50/40 border border-emerald-200/80 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              <Link2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Углы и метрика</span>
            </div>
            <div className="font-mono text-emerald-950 space-y-0.5 text-[11px]">
              {projection.angles?.triangleInteriorAngleDeg !== undefined && (
                <div className="flex justify-between">
                  <span className="text-emerald-800/80">∠ треуг.:</span>
                  <strong>{projection.angles.triangleInteriorAngleDeg.toFixed(1)}°</strong>
                </div>
              )}
              {projection.angles?.oppositeArcDeg !== undefined && (
                <div className="flex justify-between">
                  <span className="text-emerald-800/80">Мера дуги:</span>
                  <strong>{projection.angles.oppositeArcDeg.toFixed(1)}°</strong>
                </div>
              )}
              {projection.angles?.centralAngleDeg !== undefined && (
                <div className="flex justify-between">
                  <span className="text-emerald-800/80">∠ центр.:</span>
                  <strong>{projection.angles.centralAngleDeg.toFixed(1)}°</strong>
                </div>
              )}
              {projection.metric?.lengthMm !== undefined && (
                <div className="flex justify-between">
                  <span className="text-emerald-800/80">Длина:</span>
                  <strong>{projection.metric.lengthMm.toFixed(1)} мм</strong>
                </div>
              )}
              {projection.metric?.radiusMm !== undefined && !projection.metric?.lengthMm && (
                <div className="flex justify-between">
                  <span className="text-emerald-800/80">Радиус R:</span>
                  <strong>{projection.metric.radiusMm.toFixed(1)} мм</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Relations Footer */}
      {projection.relations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          {projection.relations.map((relText, idx) => (
            <span
              key={idx}
              className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 font-medium"
            >
              {relText}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
