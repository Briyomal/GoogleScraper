// components/SearchForm.jsx
"use client";

import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { districts, citiesByDistrict } from "../lib/sri-lanka-data";

export default function SearchForm() {
  const [district, setDistrict] = useState("Colombo");
  const [city, setCity] = useState("");
  const [type, setType] = useState("restaurant");
  const [radiusKm, setRadiusKm] = useState(5);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [allResults, setAllResults] = useState([]);

  // Update city options when district changes
  useEffect(() => {
    const districtCities = citiesByDistrict[district] || [];
    if (districtCities.length > 0) {
      setCity(districtCities[0]);
    } else {
      setCity("");
    }
  }, [district]);

  const businessTypes = [
    { value: "restaurant", label: "Restaurant" },
    { value: "cafe", label: "Cafe" },
    { value: "hotel", label: "Hotel" },
    { value: "salon", label: "Salon" },
    { value: "hospital", label: "Hospital" },
    { value: "pharmacy", label: "Pharmacy" },
    { value: "bank", label: "Bank" },
    { value: "gas_station", label: "Gas Station" },
    { value: "shopping_mall", label: "Shopping Mall" },
    { value: "movie_theater", label: "Movie Theater" }
  ];

  async function handleSearch(e) {
    e.preventDefault();
    console.log('Search initiated with:', { district, city, type, radiusKm });
    setLoading(true);
    try {
      const resp = await fetch(`/api/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, type, radiusKm })
      });
      
      console.log('API response status:', resp.status);
      
      const json = await resp.json();
      console.log('API response data:', json);
      
      if (!resp.ok) throw new Error(json.error || "Search failed");
      
      // Store all results and initialize pagination
      setAllResults(json.results || []);
      setTotalPages(Math.ceil((json.results || []).length / 10));
      setCurrentPage(1);
      setResults((json.results || []).slice(0, 10));
    } catch (e) {
      console.error('Search error:', e);
      alert("Error: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  const handlePageChange = (newPage) => {
    const startIndex = (newPage - 1) * 10;
    const endIndex = startIndex + 10;
    setResults(allResults.slice(startIndex, endIndex));
    setCurrentPage(newPage);
  };

  const exportToCSV = () => {
    if (allResults.length === 0) {
      alert("No data to export");
      return;
    }
    
    const headers = [
      'Name',
      'Phone',
      'Address',
      'Rating',
      'Reviews',
      'Open Now',
      'Website',
      'Status'
    ];
    
    const csvContent = [
      headers.join(','),
      ...allResults.map(item => {
        // Clean and format each field
        const name = item.name ? `"${String(item.name).replace(/"/g, '"')}"` : '';
        const phone = item.phone ? `"${String(item.phone).replace(/"/g, '"')}"` : '';
        const address = item.address ? `"${String(item.address).replace(/"/g, '"')}"` : '';
        const rating = item.rating !== null && item.rating !== undefined ? item.rating : '';
        const reviews = item.user_ratings_total !== null && item.user_ratings_total !== undefined ? item.user_ratings_total : '';
        const openNow = item.opening_hours?.open_now ? 'Yes' : (item.opening_hours?.open_now === false ? 'No' : '');
        const website = item.website ? `"${String(item.website).replace(/"/g, '"')}"` : '';
        const status = item.permanently_closed ? 'Permanently Closed' : 'Operational';
        
        return [name, phone, address, rating, reviews, openNow, website, status].join(',');
      })
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `places-search-${district}-${city.replace(/\s+/g, '-')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <form onSubmit={handleSearch} className="w-full max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="w-full">
          <Label htmlFor="district">District</Label>
          <Select className="w-full" value={district} onValueChange={(value) => setDistrict(value)}>
            <SelectTrigger className="w-full" id="district">
              <SelectValue placeholder="Select district" />
            </SelectTrigger>
            <SelectContent>
              {districts.map((districtName) => (
                <SelectItem key={districtName} value={districtName}>
                  {districtName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-full">
          <Label htmlFor="city">City</Label>
          <Select value={city} onValueChange={(value) => setCity(value)}>
            <SelectTrigger className="w-full" id="city">
              <SelectValue placeholder="Select city" />
            </SelectTrigger>
            <SelectContent>
              {(citiesByDistrict[district] || []).map((cityName) => (
                <SelectItem key={cityName} value={cityName}>
                  {cityName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="type">Business Type</Label>
          <Select value={type} onValueChange={(value) => setType(value)}>
            <SelectTrigger className="w-full" id="type">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              {businessTypes.map((businessType) => (
                <SelectItem key={businessType.value} value={businessType.value}>
                  {businessType.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="radius">Radius (km)</Label>
          <Input 
            id="radius"
            type="number" 
            value={radiusKm} 
            onChange={e=>setRadiusKm(e.target.value)} 
            placeholder="Radius in km" 
            min="1"
            max="50"
          />
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button type="submit" disabled={loading} className="w-full sm:w-auto">
          {loading ? "Searching..." : "Search"}
        </Button>
        <Button type="button" onClick={exportToCSV} disabled={allResults.length === 0} variant="outline" className="w-full sm:w-auto">
          Export to CSV
        </Button>
      </div>

      <div className="mt-8">
        {loading && <div className="text-center py-4">Loading…</div>}
        
        {results.length > 0 && (
          <>
            <div className="flex justify-between items-center mb-4">
              <p className="text-sm text-gray-600">
                Showing {Math.min((currentPage - 1) * 10 + 1, allResults.length)}-
                {Math.min(currentPage * 10, allResults.length)} of {allResults.length} results
              </p>
            </div>
            
            <div className="space-y-4">
              {results.map(r => (
                <div key={r.place_id} className="border border-gray-200 rounded-lg p-4 shadow-sm">
                  <h3 className="text-lg font-semibold mb-2">{r.name}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div><span className="font-medium">Phone:</span> {r.phone || "—"}</div>
                    <div><span className="font-medium">Address:</span> {r.address || "—"}</div>
                    <div><span className="font-medium">Rating:</span> {r.rating ?? "—"} ({r.user_ratings_total ?? 0} reviews)</div>
                    <div><span className="font-medium">Open now:</span> {r.opening_hours?.open_now ? "Yes" : (r.opening_hours?.open_now === false ? "No" : "Unknown")}</div>
                    <div>
                      <span className="font-medium">Website:</span> 
                      {r.website ? 
                        <a href={r.website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline ml-1">
                          Visit website
                        </a> : 
                        "—"
                      }
                    </div>
                    <div className={r.permanently_closed ? "text-red-600 font-medium" : "text-green-600 font-medium"}>
                      {r.permanently_closed ? "Permanently closed" : "Operational"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center mt-6 space-x-2">
                <Button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  variant="outline"
                  size="sm"
                >
                  Previous
                </Button>
                
                {[...Array(totalPages)].map((_, i) => {
                  const page = i + 1;
                  return (
                    <Button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      variant={currentPage === page ? "default" : "outline"}
                      size="sm"
                    >
                      {page}
                    </Button>
                  );
                })}
                
                <Button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  variant="outline"
                  size="sm"
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </form>
  );
}