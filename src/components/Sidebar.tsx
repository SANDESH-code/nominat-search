import React, { useState } from 'react';
import './Sidebar.css';
//catogeries
const allCategories = [
  'MLA Constituency',
  'PIN CODE',
  'MP Constituency',
  'Police Station',
  'Fire Stations',
  'Schools',
  'Govt Info',
  'Weather',
  'Bustops',
];

const Sidebar = () => {
  const [search, setSearch] = useState('');

  // filter categories by search text
  const filteredCategories = allCategories.filter((cat) =>
    cat.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="sidebar">
      <h3>Categories</h3>

      <input
        type="text"
        placeholder="Search category..."
        value={search}
        onChange={(e) => setSearch(e.target.value)} //search for the catogeri
        className="category-search"
      />

      <div className="category-list">
        {filteredCategories.length > 0 ? ( //if fileteredcatogeri has matched then length is >0
          filteredCategories.map((cat, idx) => ( //map the catogeri
            <div key={idx} className="category-box">
              {cat}
            </div>
          ))
        ) : (
          <p style={{ padding: '10px', color: 'gray' }}>No match found.</p>
        )}
      </div>
    </div>
  );
};

export default Sidebar;
