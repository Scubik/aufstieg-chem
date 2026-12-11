import React from 'react';
import { BookOpen } from 'lucide-react';

export const ResourcesScreen: React.FC = () => {
  return (
    <div className="page-scroll">
      <div className="page-container">
        <h1 className="page-title">Ресурсы</h1>

        <div className="section-card resources-empty-card">
          <div className="resources-empty-icon">
            <BookOpen size={28} />
          </div>
          <div className="resources-empty-title">Раздел пока пуст</div>
          <div className="resources-empty-desc">
            Здесь появятся полезные материалы, справочники и ресурсы по химии.
          </div>
        </div>
      </div>
    </div>
  );
};
